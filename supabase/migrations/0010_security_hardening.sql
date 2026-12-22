-- Mylance: security hardening.
-- 1. Two-step login (TOTP) enforced by the database, not only by the pages.
-- 2. Reserved names, so nobody can pose as Mylance staff.
-- 3. Spam and storage limits where there were none.
-- 4. Length, amount, currency and image-address checks on user content.
-- (0008 and 0009 are left free for work in progress on other branches.)

-- ---------- 1. two-step login ----------
-- True unless the person switched on two-step login and this session has not passed it yet.
-- A stolen password alone then opens nothing private, even through the API directly.
create function mfa_ok() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status::text = 'verified')
$$;
revoke execute on function mfa_ok() from public;
grant execute on function mfa_ok() to anon, authenticated, service_role;

-- Every write policy and function already asks is_active(); every admin action asks is_admin().
create or replace function is_active() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and not suspended) and mfa_ok() $$;
create or replace function is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from admin_users where user_id = auth.uid()) and mfa_ok() $$;

-- Restrictive: applied on top of the existing policies. Messages, payments, deliveries, order events
-- and disputes are only visible through their conversation or order, so they are covered too.
do $$
declare t text;
begin
  foreach t in array array['orders', 'conversations', 'proposals', 'payouts', 'notifications', 'order_files', 'reports', 'favourites', 'conversation_reads'] loop
    execute format('create policy %I on %I as restrictive for all to authenticated using ((select mfa_ok())) with check ((select mfa_ok()))', t || '_mfa', t);
  end loop;
  -- Public content stays readable; changing or removing it needs the second step.
  foreach t in array array['profiles', 'portfolio_items', 'services', 'service_packages'] loop
    execute format('create policy %I on %I as restrictive for update to authenticated using ((select mfa_ok()))', t || '_mfa_update', t);
    execute format('create policy %I on %I as restrictive for delete to authenticated using ((select mfa_ok()))', t || '_mfa_delete', t);
  end loop;
end $$;
create policy storage_mfa on storage.objects as restrictive for all to authenticated
  using ((select public.mfa_ok())) with check ((select public.mfa_ok()));

-- ---------- 2. reserved names ----------
create function guard_profile_names() returns trigger language plpgsql security definer set search_path = public as $$
declare
  bad_user boolean := new.username ~ '(mylance|^(admin|administrator|support|help|staff|team|official|moderator|security|billing|payments?|root|system)[0-9_]*$)';
  bad_name boolean := new.display_name ~* '(my\s*lance|^\s*(admin|administrator|support|moderator|staff)\s*$)';
begin
  if exists (select 1 from admin_users where user_id = new.id) then return new; end if;
  if tg_op = 'INSERT' then
    -- Sign-up must not fail: give a neutral name that the person can change.
    if bad_user then new.username := 'member_' || left(replace(new.id::text, '-', ''), 12); end if;
    if bad_name then new.display_name := 'New member'; end if;
    return new;
  end if;
  if (bad_user and new.username is distinct from old.username) or (bad_name and new.display_name is distinct from old.display_name) then
    raise exception 'reserved_name';
  end if;
  return new;
end $$;
revoke execute on function guard_profile_names() from public, anon, authenticated;
create trigger profiles_guard_names before insert or update of username, display_name on profiles
  for each row execute function guard_profile_names();

-- ---------- 3. limits ----------
-- Same rule as before, plus a lock per person so parallel requests cannot slip past the count.
create or replace function _rate_limit() returns trigger language plpgsql security definer set search_path = public as $$
declare
  col text := tg_argv[0];          -- column identifying the author, or '*' for a table-wide limit
  lim int := tg_argv[1]::int;      -- maximum rows in the window
  win interval := tg_argv[2]::interval;
  n int;
begin
  if coalesce(auth.role(), '') = 'service_role' or is_admin() then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(tg_table_name || ':' || col || ':' || coalesce(to_jsonb(new) ->> col, ''), 0));
  if col = '*' then
    execute format('select count(*) from %I.%I where created_at > now() - $1', tg_table_schema, tg_table_name)
      using win into n;
  else
    execute format('select count(*) from %I.%I t where t.%I = ($1).%I and t.created_at > now() - $2',
                   tg_table_schema, tg_table_name, col, col)
      using new, win into n;
  end if;
  if n >= lim then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  return new;
end $$;
revoke all on function _rate_limit() from public, anon, authenticated;

create index if not exists orders_client_created_idx on orders (client_id, created_at desc);
create index if not exists conversations_a_created_idx on conversations (user_a, created_at desc);
create trigger rl_orders_hour before insert on orders for each row execute function _rate_limit('client_id', '10', '1 hour');
create trigger rl_orders_day before insert on orders for each row execute function _rate_limit('client_id', '30', '1 day');
create trigger rl_conversations_day before insert on conversations for each row execute function _rate_limit('user_a', '30', '1 day');

-- Conversations are only started through start_conversation(), which checks the other person exists,
-- is not suspended, and reuses an existing conversation. The direct route skipped those checks.
drop policy conv_insert on conversations;
revoke insert (user_a, user_b, context) on conversations from authenticated;

-- One cancellation request per side per day: each one notifies and emails the other person.
create or replace function request_cancellation(p_order uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare o orders; a text;
begin
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'not_found'; end if;
  a := case when auth.uid() = o.client_id then 'client' when auth.uid() = o.freelancer_id then 'freelancer' end;
  if a is null or not is_active() then raise exception 'not_found'; end if;
  if o.status not in ('payment_confirmed', 'in_progress', 'delivered', 'revision_requested') then raise exception 'not_cancellable'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 10 then raise exception 'reason_too_short'; end if;
  if exists (select 1 from order_events e where e.order_id = o.id and e.created_at > now() - interval '1 day'
              and e.text like 'cancellation requested by ' || a || ':%') then raise exception 'rate_limited'; end if;
  insert into order_events (order_id, text) values (o.id, 'cancellation requested by ' || a || ': ' || btrim(p_reason));
  insert into notifications (user_id, text, href)
  values (case when a = 'client' then o.freelancer_id else o.client_id end,
          'Cancellation requested on "' || o.title || '"', '/dashboard/orders/' || o.id);
end $$;

-- Public images: at most 100 per person, so one account cannot fill the free storage.
create function image_quota_ok() returns boolean language sql stable security definer set search_path = '' as $$
  select count(*) < 100 from storage.objects where bucket_id = 'public-images' and name like auth.uid()::text || '/%'
$$;
revoke execute on function image_quota_ok() from public;
grant execute on function image_quota_ok() to authenticated;
drop policy public_images_insert on storage.objects;
create policy public_images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'public-images' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active() and public.image_quota_ok());

-- With moderation on, editing an approved service sends it back for review.
create function services_remoderate() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.moderation = 'approved' and old.moderation = 'approved' and not is_admin()
     and (new.title, new.description, new.requirements, new.cover_url, new.tags) is distinct from (old.title, old.description, old.requirements, old.cover_url, old.tags)
     and coalesce((select (value ->> 'require')::boolean from platform_settings where key = 'moderation'), false)
  then new.moderation := 'pending'; end if;
  return new;
end $$;
revoke execute on function services_remoderate() from public, anon, authenticated;
create trigger services_remoderate before update of title, description, requirements, cover_url, tags on services
  for each row execute function services_remoderate();

-- ---------- 4. checks on content ----------
-- Images must be ones uploaded here. An outside address would let someone log every visitor's IP address.
alter table profiles
  add constraint profiles_avatar_own check (avatar_url = '' or avatar_url ~ '^https://ewerltwooqkqddhxidsy\.supabase\.co/storage/v1/object/public/public-images/[A-Za-z0-9._/-]+$'),
  add constraint profiles_sizes check (char_length(timezone) <= 64 and cardinality(skills) <= 30 and cardinality(languages) <= 20
    and octet_length(skills::text) <= 4000 and octet_length(languages::text) <= 2000);
alter table services
  add constraint services_cover_own check (cover_url = '' or cover_url ~ '^https://ewerltwooqkqddhxidsy\.supabase\.co/storage/v1/object/public/public-images/[A-Za-z0-9._/-]+$'),
  add constraint services_sizes check (char_length(slug) <= 150 and slug ~ '^[a-z0-9-]+$' and char_length(requirements) <= 5000
    and cardinality(tags) <= 20 and octet_length(tags::text) <= 2000);
alter table portfolio_items
  add constraint portfolio_image_own check (image_url = '' or image_url ~ '^https://ewerltwooqkqddhxidsy\.supabase\.co/storage/v1/object/public/public-images/[A-Za-z0-9._/-]+$'),
  add constraint portfolio_url_size check (char_length(url) <= 500);
-- Prices are in EUR everywhere on the site; at most 100,000 EUR per item.
alter table service_packages
  add constraint packages_eur check (currency = 'EUR'),
  add constraint packages_sizes check (price_minor <= 10000000 and revisions <= 100 and char_length(description) <= 2000
    and cardinality(features) <= 30 and octet_length(features::text) <= 6000);
alter table projects
  add constraint projects_eur check (currency = 'EUR'),
  add constraint projects_sizes check (budget_max_minor <= 100000000 and cardinality(skills) <= 30 and octet_length(skills::text) <= 4000);
alter table proposals
  add constraint proposals_eur check (currency = 'EUR'),
  add constraint proposals_sizes check (price_minor <= 10000000 and delivery_days <= 730);
alter table orders add constraint orders_requirements_size check (char_length(requirements) <= 10000);
alter table order_deliveries add constraint deliveries_size check (char_length(notes) <= 10000);
alter table order_events add constraint events_size check (char_length(text) <= 11000);
alter table disputes add constraint disputes_size check (char_length(reason) <= 5000);

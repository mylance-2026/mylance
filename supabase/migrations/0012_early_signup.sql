-- Mylance: accounts before the opening.
-- 1. A switch that keeps the marketplace closed in the database too, not only in the pages.
-- 2. Who agreed to receive Mylance news, and when.

-- ---------- 1. closed until the opening ----------
-- To open, together with OPENING_SOON in next.config.ts:
--   update platform_settings set value = '{"on":false}', updated_at = now() where key = 'opening_soon';
insert into platform_settings (key, value) values ('opening_soon', '{"on":true}') on conflict (key) do nothing;

create function site_open() returns boolean language sql stable security definer set search_path = '' as $$
  select not coalesce((select (value ->> 'on')::boolean from public.platform_settings where key = 'opening_soon'), false)
      or public.is_admin()
$$;
revoke execute on function site_open() from public;
grant execute on function site_open() to anon, authenticated, service_role;

-- Every write policy and function already asks is_active(), so early accounts can publish, order and message nothing.
create or replace function is_active() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and not suspended) and mfa_ok() and site_open() $$;

-- The names of people who joined early are not public before the opening.
create policy profiles_closed on profiles as restrictive for select using (id = (select auth.uid()) or (select site_open()));

-- ---------- 2. news by email ----------
-- One row per person who ever said yes. "wording" is the sentence they agreed to, kept as proof of consent.
create table news_consent (
  user_id uuid primary key references auth.users(id) on delete cascade,
  agreed boolean not null,
  changed_at timestamptz not null default now(),
  given_at text not null check (given_at in ('signup', 'account')),
  wording text not null
);
alter table news_consent enable row level security;
revoke all on news_consent from anon, authenticated;
grant select on news_consent to authenticated;
create policy news_consent_read on news_consent for select to authenticated using (user_id = (select auth.uid()));

create function news_wording() returns text language sql immutable set search_path = '' as
$$ select 'Send me Mylance news by email. Optional, and I can stop at any time.' $$;
revoke execute on function news_wording() from public, anon, authenticated;

-- The box on the sign-up form travels with the new account. No box, or anything but a yes: nothing is stored.
create function save_signup_news() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.raw_user_meta_data ->> 'news' = 'true' then
    insert into public.news_consent (user_id, agreed, given_at, wording) values (new.id, true, 'signup', public.news_wording());
  end if;
  return new;
end $$;
revoke execute on function save_signup_news() from public, anon, authenticated;
create trigger on_auth_user_news after insert on auth.users for each row execute function save_signup_news();

-- Yes or no from the person's own account.
create function set_news(p_on boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_on is null or not public.mfa_ok() then raise exception 'not_allowed'; end if;
  insert into public.news_consent as n (user_id, agreed, given_at, wording) values (auth.uid(), p_on, 'account', public.news_wording())
  on conflict (user_id) do update set agreed = excluded.agreed, changed_at = now(), given_at = excluded.given_at, wording = excluded.wording
    where n.agreed is distinct from excluded.agreed;
end $$;
revoke execute on function set_news(boolean) from public, anon;
grant execute on function set_news(boolean) to authenticated;

-- For the owner: the only people news may be sent to. They said yes and confirmed that the address is theirs.
create function news_list() returns table (email text, name text, is_client boolean, is_freelancer boolean, agreed_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select u.email::text, p.display_name, p.is_client, p.is_freelancer, n.changed_at
    from public.news_consent n join auth.users u on u.id = n.user_id join public.profiles p on p.id = n.user_id
    where n.agreed and u.email_confirmed_at is not null and not p.suspended
    order by n.changed_at desc;
end $$;
revoke execute on function news_list() from public, anon;
grant execute on function news_list() to authenticated;

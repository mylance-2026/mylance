-- Mylance: what had to be fixed before the opening. Services saved in one step, refunds that really send the
-- money back, a way out of a paid order that never starts, cancellation by agreement, payout details,
-- earnings held for a while, card payments taken back by a bank, and alerts to the owner.

-- ---------- settings ----------
insert into platform_settings (key, value) values
  ('moderation', '{"require":true}'), ('auto_complete', '{"days":7}'), ('payout_hold', '{"days":14}'), ('start_limit', '{"days":5}')
on conflict (key) do update set value = excluded.value, updated_at = now();
drop policy settings_read on platform_settings;
create policy settings_read on platform_settings for select
  using (key in ('fees', 'auto_complete', 'moderation', 'payout_hold', 'start_limit') or is_admin());
create function _setting_days(p_key text, p_default int) returns int language sql stable security definer set search_path = public as $$
  select coalesce((select (value->>'days')::int from platform_settings where key = p_key), p_default)
$$;

-- ---------- services: the service and its packages are saved together, or not at all ----------
-- Runs with the caller's own rights, so row level security and the column grants still decide.
create function save_service(p_id uuid, p_slug text, p_category text, p_title text, p_description text, p_tags text[],
  p_requirements text, p_cover text, p_status text, p_packages jsonb) returns text
language plpgsql set search_path = public as $$
declare v_id uuid := p_id; v_slug text := p_slug; n int := 0;
begin
  if auth.uid() is null or not is_active() then raise exception 'not_allowed'; end if;
  if jsonb_typeof(p_packages) is distinct from 'array' or jsonb_array_length(p_packages) = 0 then raise exception 'packages_required'; end if;
  if v_id is null then
    loop
      begin
        insert into services (seller_id, category_slug, slug, title, description, tags, requirements, cover_url, status)
        values (auth.uid(), p_category, v_slug, p_title, p_description, coalesce(p_tags, '{}'), coalesce(p_requirements, ''), coalesce(p_cover, ''), coalesce(p_status, 'draft'))
        returning id into v_id;
        exit;
      exception when unique_violation then
        n := n + 1;
        if n > 5 then raise; end if;
        v_slug := left(p_slug, 60) || '-' || left(md5(random()::text), 5);
      end;
    end loop;
  else
    -- No status given: a published service stays published, a paused one stays paused.
    update services set category_slug = p_category, title = p_title, description = p_description, tags = coalesce(p_tags, '{}'),
           requirements = coalesce(p_requirements, ''), cover_url = coalesce(p_cover, cover_url), status = coalesce(p_status, status)
     where id = v_id and seller_id = auth.uid() returning slug into v_slug;
    if not found then raise exception 'not_found'; end if;
  end if;
  delete from service_packages where service_id = v_id;
  insert into service_packages (service_id, tier, price_minor, currency, delivery_days, revisions, description, features)
  select v_id, p.tier, p.price_minor, 'EUR', p.delivery_days, p.revisions, coalesce(p.description, ''), coalesce(p.features, '{}')
    from jsonb_to_recordset(p_packages) as p(tier text, price_minor bigint, delivery_days int, revisions int, description text, features text[]);
  return v_slug;
end $$;

-- With approval on: editing an approved service, or publishing a rejected one again, sends it back for review.
create or replace function services_remoderate() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if is_admin() then return new; end if;
  if old.moderation = 'rejected' and new.moderation = 'rejected' and new.status = 'published' and old.status <> 'published' then
    new.moderation := 'pending';
  elsif new.moderation = 'approved' and old.moderation = 'approved'
     and (new.title, new.description, new.requirements, new.cover_url, new.tags) is distinct from (old.title, old.description, old.requirements, old.cover_url, old.tags)
     and coalesce((select (value ->> 'require')::boolean from platform_settings where key = 'moderation'), false)
  then new.moderation := 'pending'; end if;
  return new;
end $$;
drop trigger services_remoderate on services;
create trigger services_remoderate before update of title, description, requirements, cover_url, tags, status on services
  for each row execute function services_remoderate();

-- ---------- alerts to the owner ----------
-- Emailed to support@mylance.in by /api/notify, and shown in the notifications of every admin. Server only.
create table admin_alerts (
  id bigint generated always as identity primary key,
  text text not null, body text not null default '', reply_to text not null default '', href text not null default '/admin',
  created_at timestamptz not null default now(), emailed_at timestamptz
);
alter table admin_alerts enable row level security;
revoke all on admin_alerts from anon, authenticated;
grant select, update on admin_alerts to service_role;
create index admin_alerts_unsent_idx on admin_alerts (created_at) where emailed_at is null;

create function _alert_admin(p_text text, p_body text, p_href text, p_reply_to text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into admin_alerts (text, body, href, reply_to) values (p_text, left(coalesce(p_body, ''), 6000), p_href, coalesce(p_reply_to, ''));
  insert into notifications (user_id, text, href, email_skipped) select user_id, p_text, p_href, true from admin_users;
end $$;

create function alert_admin_new() returns trigger language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if tg_table_name = 'disputes' then
    select title into t from orders where id = new.order_id;
    perform _alert_admin('New dispute on "' || t || '"', new.reason, '/admin/disputes');
  elsif tg_table_name = 'reports' then
    select title into t from services where id = new.service_id;
    perform _alert_admin('Someone reported the service "' || t || '"', new.reason, '/admin/reports');
  elsif tg_table_name = 'contact_messages' then
    perform _alert_admin('New message from ' || new.name, new.message, '/admin/settings', new.email);
  elsif tg_table_name = 'payouts' then
    select display_name into t from profiles where id = new.user_id;
    perform _alert_admin(t || ' asks for a payout of ' || new.currency || ' ' || to_char(new.amount_minor / 100.0, 'FM999999990.00'), '', '/admin/payouts');
  end if;
  return null;
end $$;
create trigger disputes_alert after insert on disputes for each row execute function alert_admin_new();
create trigger reports_alert after insert on reports for each row execute function alert_admin_new();
create trigger contact_alert after insert on contact_messages for each row execute function alert_admin_new();
create trigger payouts_alert after insert on payouts for each row execute function alert_admin_new();

create function alert_admin_service() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'published' and new.moderation = 'pending'
     and (tg_op = 'INSERT' or old.status <> 'published' or old.moderation <> 'pending')
     -- Publishing and pausing again and again is one alert a day, not a flood.
     and not exists (select 1 from admin_alerts a where a.body = 'Service ' || new.id and a.created_at > now() - interval '1 day' and a.emailed_at is null) then
    perform _alert_admin('A service waits for your approval: "' || new.title || '"', 'Service ' || new.id, '/admin/services');
  end if;
  return null;
end $$;
create trigger services_alert after insert or update of status, moderation, title, description, requirements, cover_url, tags on services
  for each row execute function alert_admin_service();

create function alert_admin_payment() returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform _alert_admin(case new.action
      when 'payment.amount_mismatch' then 'A payment does not match its order. Check it in Stripe.'
      when 'payment.order_not_pending' then 'An order was paid twice, or after it was cancelled. Refund the extra payment in Stripe.'
      when 'payment.refund_failed' then 'A refund did not go through. Check it in Stripe.'
      when 'payment.chargeback' then 'A client''s bank wants a payment back. Answer it in Stripe before the deadline.'
      when 'payment.chargeback_won' then 'A payment the bank questioned is settled in your favour.'
      when 'payment.chargeback_lost' then 'A client''s bank took a payment back. The freelancer''s earnings stay on hold until you decide.'
      else 'Payment event to check: ' || new.action end,
    coalesce(new.entity, '') || ' ' || coalesce(new.entity_id, '') || coalesce(E'\n' || new.detail::text, ''), '/admin/orders');
  return null;
end $$;
create trigger audit_payment_alert after insert on audit_logs for each row when (new.action like 'payment.%') execute function alert_admin_payment();

-- ---------- order steps ----------
-- Mirror of src/lib/domain/order-state.ts (a test keeps them identical). A paid order can no longer be
-- "cancelled": it ends as completed or refunded, so money never stays behind without an owner.
delete from order_transitions where to_status = 'cancelled' and from_status <> 'pending_payment';
insert into order_transitions values
  ('pending_payment','cancelled','freelancer'), ('payment_confirmed','disputed','client'),
  ('in_progress','refunded','system'), ('delivered','refunded','system'), ('revision_requested','refunded','system'),
  ('in_progress','refunded','admin'), ('delivered','refunded','admin'), ('revision_requested','refunded','admin');

alter table orders
  add column paid_at timestamptz,
  add column start_reminded_at timestamptz,
  add column review_reminded_at timestamptz,
  -- The client's bank is questioning or has taken back the payment: the earnings cannot be withdrawn.
  add column payment_contested boolean not null default false;
update orders set paid_at = updated_at where status = 'payment_confirmed';
create function orders_set_paid_at() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status = 'payment_confirmed' and old.status is distinct from 'payment_confirmed' then new.paid_at := now(); end if;
  return new;
end $$;
create trigger orders_paid_at before update of status on orders for each row execute function orders_set_paid_at();

-- ---------- refunds ----------
-- The database decides that an order is refunded; the site then sends the money back through Stripe
-- (src/lib/server/refunds.ts, every minute) and reports the result with finish_refund().
alter table payments
  add column refund_attempts int not null default 0,
  add column refund_next_at timestamptz,
  add column refund_error text not null default '';
create index payments_refund_due_idx on payments (refund_next_at) where status = 'refund_pending';

create function _refund_order(p_order uuid, p_actor text, p_note text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform 1 from orders where id = p_order for update;
  -- While the bank holds the money, a refund would pay the client twice.
  if exists (select 1 from orders o join payments p on p.order_id = o.id where o.id = p_order and o.payment_contested and p.status = 'succeeded') then
    raise exception 'payment_contested';
  end if;
  perform _apply_transition(p_order, 'refunded', p_actor, p_note);
  update payments set status = case when provider = 'stripe' then 'refund_pending' else 'refunded' end, refund_next_at = now()
   where order_id = p_order and status = 'succeeded';
  update disputes set status = 'resolved', resolution = 'refunded' where order_id = p_order and status = 'open';
end $$;

create function finish_refund(p_payment uuid, p_ok boolean, p_error text default '') returns void
language plpgsql security definer set search_path = public as $$
declare p payments; o orders;
begin
  select * into p from payments where id = p_payment for update;
  if not found or p.status <> 'refund_pending' then return; end if;
  select * into o from orders where id = p.order_id;
  if p_ok then
    update payments set status = 'refunded', refund_error = '' where id = p.id;
    insert into notifications (user_id, text, href)
    values (o.client_id, 'Your refund of ' || p.currency || ' ' || to_char(p.amount_minor / 100.0, 'FM999999990.00') || ' for "' || o.title || '" is on its way. Banks usually need 5 to 10 days.', '/dashboard/orders/' || o.id);
  else
    update payments set refund_attempts = refund_attempts + 1, refund_error = left(coalesce(p_error, ''), 500), refund_next_at = now() + interval '1 hour' where id = p.id;
    if p.refund_attempts = 0 then
      insert into audit_logs (action, entity, entity_id, detail)
      values ('payment.refund_failed', 'order', o.id::text, jsonb_build_object('title', o.title, 'payment', p.provider_ref, 'error', left(coalesce(p_error, ''), 500)));
    end if;
  end if;
end $$;

create or replace function order_transition(p_order uuid, p_to text, p_note text default '') returns void
language plpgsql security definer set search_path = public as $$
declare o orders; a text;
begin
  select * into o from orders where id = p_order;
  if not found then raise exception 'not_found'; end if;
  a := case when auth.uid() = o.client_id then 'client' when auth.uid() = o.freelancer_id then 'freelancer' when is_admin() then 'admin' end;
  if a is null then raise exception 'not_found'; end if;
  if a <> 'admin' and not is_active() then raise exception 'suspended'; end if;
  if p_to = 'disputed' then raise exception 'use_open_dispute'; end if;
  if p_to = 'payment_confirmed' then raise exception 'system_only'; end if;
  -- A refund moves money, so it has its own functions.
  if p_to = 'refunded' then raise exception 'use_refund'; end if;
  perform _apply_transition(p_order, p_to, a, p_note);
end $$;

create or replace function resolve_dispute(p_dispute uuid, p_outcome text) returns void
language plpgsql security definer set search_path = public as $$
declare d disputes;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  if p_outcome not in ('completed', 'refunded') then raise exception 'bad_outcome'; end if;
  select * into d from disputes where id = p_dispute for update;
  if not found or d.status <> 'open' then raise exception 'not_found'; end if;
  if p_outcome = 'refunded' then perform _refund_order(d.order_id, 'admin', 'dispute resolved');
  else perform _apply_transition(d.order_id, p_outcome, 'admin', 'dispute resolved'); end if;
  update disputes set status = 'resolved', resolution = p_outcome where id = d.id;
  insert into audit_logs (actor_id, action, entity, entity_id) values (auth.uid(), 'dispute.resolve', 'dispute', d.id::text);
end $$;

create function admin_refund_order(p_order uuid, p_reason text default '') returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _require_admin();
  perform _refund_order(p_order, 'admin', left(coalesce(nullif(btrim(p_reason), ''), 'refunded by Mylance'), 1000));
  perform _audit('order.refund', 'order', p_order::text);
end $$;

-- The freelancer says no: an unpaid order is cancelled, a paid one is refunded in full.
create function decline_order(p_order uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  select * into o from orders where id = p_order for update;
  if not found or o.freelancer_id is distinct from auth.uid() or not is_active() then raise exception 'not_found'; end if;
  if o.status not in ('pending_payment', 'payment_confirmed') then raise exception 'already_started'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 10 then raise exception 'reason_too_short'; end if;
  if o.status = 'pending_payment' then perform _apply_transition(o.id, 'cancelled', 'freelancer', 'declined by the freelancer: ' || left(btrim(p_reason), 1000));
  else perform _refund_order(o.id, 'system', 'declined by the freelancer: ' || left(btrim(p_reason), 1000)); end if;
end $$;

-- ---------- cancellation by agreement ----------
create table cancellations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  requested_by uuid not null references profiles(id),
  reason text not null check (char_length(reason) between 10 and 5000),
  status text not null default 'open' check (status in ('open', 'accepted', 'refused', 'closed')),
  created_at timestamptz not null default now(), answered_at timestamptz
);
create unique index cancellations_one_open on cancellations (order_id) where status = 'open';
create index cancellations_order_idx on cancellations (order_id);
alter table cancellations enable row level security;
revoke all on cancellations from anon, authenticated;
grant select on cancellations to authenticated;
create policy cancellations_read on cancellations for select using (exists (select 1 from orders o where o.id = order_id));

-- An order that ends, or goes to a dispute, takes the open request with it.
create function close_cancellations() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('completed', 'cancelled', 'refunded', 'disputed') and new.status is distinct from old.status then
    update cancellations set status = 'closed', answered_at = now() where order_id = new.id and status = 'open';
  end if;
  return null;
end $$;
create trigger orders_close_cancellations after update of status on orders for each row execute function close_cancellations();

create function answer_cancellation(p_order uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare o orders; c cancellations;
begin
  select * into o from orders where id = p_order for update;
  if not found or auth.uid() is null or auth.uid() not in (o.client_id, o.freelancer_id) or not is_active() then raise exception 'not_found'; end if;
  select * into c from cancellations where order_id = o.id and status = 'open' for update;
  if not found then raise exception 'no_cancellation'; end if;
  if c.requested_by = auth.uid() then raise exception 'own_cancellation'; end if;
  update cancellations set status = case when p_accept then 'accepted' else 'refused' end, answered_at = now() where id = c.id;
  if p_accept then
    perform _refund_order(o.id, 'system', 'cancelled by agreement');
  else
    insert into order_events (order_id, text) values (o.id, 'cancellation refused');
    insert into notifications (user_id, text, href)
    values (c.requested_by, 'Your request to cancel "' || o.title || '" was refused. If you cannot agree, you can open a dispute.', '/dashboard/orders/' || o.id);
  end if;
end $$;

-- One request per side per day, as before. When the other side already asked, both agree: the order is cancelled.
create or replace function request_cancellation(p_order uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare o orders; a text; c cancellations;
begin
  select * into o from orders where id = p_order for update;
  if not found then raise exception 'not_found'; end if;
  a := case when auth.uid() = o.client_id then 'client' when auth.uid() = o.freelancer_id then 'freelancer' end;
  if a is null or not is_active() then raise exception 'not_found'; end if;
  if o.status not in ('payment_confirmed', 'in_progress', 'delivered', 'revision_requested') then raise exception 'not_cancellable'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 10 then raise exception 'reason_too_short'; end if;
  select * into c from cancellations where order_id = o.id and status = 'open';
  if found and c.requested_by <> auth.uid() then perform answer_cancellation(o.id, true); return; end if;
  if exists (select 1 from cancellations x where x.order_id = o.id and x.requested_by = auth.uid() and x.created_at > now() - interval '1 day') then raise exception 'rate_limited'; end if;
  if c.id is not null then raise exception 'cancellation_open'; end if;
  insert into cancellations (order_id, requested_by, reason) values (o.id, auth.uid(), left(btrim(p_reason), 5000));
  insert into order_events (order_id, text) values (o.id, 'cancellation requested by ' || a || ': ' || left(btrim(p_reason), 5000));
  insert into notifications (user_id, text, href)
  values (case when a = 'client' then o.freelancer_id else o.client_id end,
          'Cancellation requested on "' || o.title || '". Please accept or refuse.', '/dashboard/orders/' || o.id);
end $$;

-- ---------- deadlines ----------
-- When the client's time to review ends. Paused while a cancellation request waits for an answer.
create function _review_ends(p_order uuid) returns timestamptz language sql stable security definer set search_path = public as $$
  select case when exists (select 1 from cancellations where order_id = p_order and status = 'open') then null
    else greatest((select max(created_at) from order_deliveries where order_id = p_order),
                  (select max(answered_at) from cancellations where order_id = p_order and status = 'refused'))
         + make_interval(days => _setting_days('auto_complete', 7)) end
$$;

create or replace function auto_complete_orders() returns int language plpgsql security definer set search_path = public as $$
declare d int := _setting_days('auto_complete', 7); n int := 0; r record;
begin
  for r in select o.id from orders o where o.status = 'delivered' and not o.payment_contested and _review_ends(o.id) < now() loop
    perform _apply_transition(r.id, 'completed', 'system', 'approved automatically after ' || d || ' days without a reply');
    n := n + 1;
  end loop;
  return n;
end $$;

-- Every hour: remind the client before a delivery is approved automatically, remind the freelancer to start,
-- and give the client the money back when a paid order was never started.
create function chase_orders() returns void language plpgsql security definer set search_path = public as $$
declare lim int := _setting_days('start_limit', 5); r record; n int; ends timestamptz;
begin
  for r in select * from orders o where o.status = 'delivered' and not o.payment_contested loop
    ends := _review_ends(r.id);
    if ends - interval '2 days' < now() and ends > now() and coalesce(r.review_reminded_at, '-infinity') < ends - interval '2 days' then
      insert into notifications (user_id, text, href)
      values (r.client_id, 'Please review the delivery of "' || r.title || '". Without an answer it is approved automatically on ' || to_char(ends, 'FMDD FMMonth') || '.', '/dashboard/orders/' || r.id);
      update orders set review_reminded_at = now() where id = r.id;
    end if;
  end loop;
  for r in select * from orders o where o.status = 'payment_confirmed' and not o.payment_contested and o.paid_at < now() - make_interval(days => greatest(lim - 2, 0)) loop
    if r.paid_at < now() - make_interval(days => lim) then
      begin
        perform _refund_order(r.id, 'system', 'the work was not started within ' || lim || ' days');
      exception when others then
        -- One order that fails must not stop the others.
        raise warning 'chase_orders %: %', r.id, sqlerrm;
      end;
    elsif r.start_reminded_at is null then
      insert into notifications (user_id, text, href)
      values (r.freelancer_id, 'Start the work on "' || r.title || '" before ' || to_char(r.paid_at + make_interval(days => lim), 'FMDD FMMonth') || ', or the client is refunded.', '/dashboard/orders/' || r.id);
      update orders set start_reminded_at = now() where id = r.id;
    end if;
  end loop;
end $$;
select cron.schedule('mylance-chase-orders', '35 * * * *', $$select public.chase_orders()$$);

-- ---------- payout details ----------
create table payout_accounts (
  user_id uuid primary key references profiles(id) on delete cascade,
  method text not null check (method in ('bank', 'wise', 'payoneer')),
  holder text not null check (char_length(holder) between 2 and 120),
  account text not null check (char_length(account) between 4 and 200),
  bank_code text not null default '' check (char_length(bank_code) <= 40),
  country text not null check (country ~ '^[A-Z]{2}$'),
  updated_at timestamptz not null default now()
);
alter table payout_accounts enable row level security;
revoke all on payout_accounts from anon, authenticated;
grant select on payout_accounts to authenticated;
create policy payout_accounts_own on payout_accounts for select using (user_id = auth.uid() and (select mfa_ok()));

create function save_payout_account(p_method text, p_holder text, p_account text, p_bank_code text, p_country text) returns void
language plpgsql security definer set search_path = public as $$
declare acc text := btrim(coalesce(p_account, '')); code text := upper(regexp_replace(coalesce(p_bank_code, ''), '\s', '', 'g')); changed boolean;
begin
  if auth.uid() is null or not is_active() then raise exception 'not_allowed'; end if;
  if p_method = 'bank' then
    acc := upper(regexp_replace(acc, '[\s-]', '', 'g'));
    if acc !~ '^[A-Z0-9]{6,34}$' or code !~ '^[A-Z0-9]{4,20}$' then raise exception 'bad_account'; end if;
  elsif p_method in ('wise', 'payoneer') then
    if acc !~ '^\S+@\S+\.\S+$' then raise exception 'bad_account_email'; end if;
    code := '';
  else raise exception 'bad_account'; end if;
  if char_length(btrim(coalesce(p_holder, ''))) < 2 or coalesce(p_country, '') !~ '^[A-Z]{2}$' then raise exception 'bad_account'; end if;
  changed := exists (select 1 from payout_accounts where user_id = auth.uid());
  insert into payout_accounts (user_id, method, holder, account, bank_code, country)
  values (auth.uid(), p_method, left(btrim(p_holder), 120), left(acc, 200), code, p_country)
  on conflict (user_id) do update set method = excluded.method, holder = excluded.holder, account = excluded.account, bank_code = excluded.bank_code, country = excluded.country, updated_at = now();
  -- A thief who changes where the money goes cannot do it quietly.
  if changed then
    insert into notifications (user_id, text, href)
    values (auth.uid(), 'Your payout details were changed. If this was not you, change your password and write to support@mylance.in.', '/dashboard/earnings');
  end if;
end $$;

-- Where to send this payout: a copy of the details at the moment of the request.
alter table payouts add column destination jsonb;

-- ---------- balance: earnings are held for a while, and kept back when the bank questions the payment ----------
create or replace function _available_balance(p_user uuid, p_currency text) returns bigint
language sql stable security definer set search_path = public as $$
  select coalesce((select sum(base_minor - freelancer_fee_minor) from orders where freelancer_id = p_user and status = 'completed' and currency = p_currency
                    and not payment_contested and coalesce(closed_at, updated_at) <= now() - make_interval(days => _setting_days('payout_hold', 14))), 0)
       - coalesce((select sum(amount_minor) from payouts where user_id = p_user and currency = p_currency and status in ('pending','paid')), 0)
$$;

create or replace function request_payout(p_amount bigint, p_currency text default 'EUR') returns uuid
language plpgsql security definer set search_path = public as $$
declare pid uuid; a payout_accounts;
begin
  if auth.uid() is null or not is_active() then raise exception 'not_allowed'; end if;
  perform 1 from profiles where id = auth.uid() for update;   -- serialise concurrent requests
  if p_amount is null or p_amount <= 0 then raise exception 'bad_amount'; end if;
  if p_amount > _available_balance(auth.uid(), p_currency) then raise exception 'insufficient_balance'; end if;
  select * into a from payout_accounts where user_id = auth.uid();
  if not found then raise exception 'payout_details_required'; end if;
  insert into payouts (user_id, amount_minor, currency, destination)
  values (auth.uid(), p_amount, p_currency, jsonb_build_object('method', a.method, 'holder', a.holder, 'account', a.account, 'bank_code', a.bank_code, 'country', a.country))
  returning id into pid;
  return pid;
end $$;

-- ---------- card payments taken back by the client's bank ----------
-- Called by the Stripe webhook. p_state: opened, won (also a closed enquiry) or lost.
create function record_chargeback(p_ref text, p_state text, p_detail jsonb default '{}') returns void
language plpgsql security definer set search_path = public as $$
declare p payments; o orders;
begin
  if p_state not in ('opened', 'won', 'lost') then raise exception 'bad_state'; end if;
  select * into p from payments where provider = 'stripe' and provider_ref = p_ref for update;
  if found then
    select * into o from orders where id = p.order_id for update;
    update orders set payment_contested = (p_state <> 'won') where id = o.id;
    if p_state = 'lost' then update payments set status = 'refunded' where id = p.id and status in ('succeeded', 'refund_pending'); end if;
    insert into notifications (user_id, text, href) values (o.freelancer_id, case p_state
      when 'opened' then 'The client''s bank is questioning the payment for "' || o.title || '". These earnings are on hold until it is settled. If the work is not finished, please pause it.'
      when 'won' then 'The payment for "' || o.title || '" is confirmed again. These earnings are no longer on hold.'
      else 'The client''s bank took back the payment for "' || o.title || '". These earnings stay on hold; Mylance will contact you.' end, '/dashboard/orders/' || o.id);
  end if;
  insert into audit_logs (action, entity, entity_id, detail)
  values (case p_state when 'opened' then 'payment.chargeback' else 'payment.chargeback_' || p_state end, 'order', coalesce(o.id::text, 'unknown'),
          coalesce(p_detail, '{}') || jsonb_build_object('payment', p_ref, 'title', o.title));
end $$;

create function admin_release_earnings(p_order uuid) returns void
language plpgsql security definer set search_path = public as $$
declare o orders;
begin
  perform _require_admin();
  update orders set payment_contested = false where id = p_order and payment_contested returning * into o;
  if not found then raise exception 'not_found'; end if;
  insert into notifications (user_id, text, href)
  values (o.freelancer_id, 'The earnings from "' || o.title || '" are no longer on hold.', '/dashboard/earnings');
  perform _audit('order.release_earnings', 'order', p_order::text);
end $$;

-- ---------- who may call what ----------
revoke execute on function _setting_days(text, int), _alert_admin(text, text, text, text), alert_admin_new(), alert_admin_service(), alert_admin_payment(),
  orders_set_paid_at(), _refund_order(uuid, text, text), close_cancellations(), _review_ends(uuid), chase_orders(),
  finish_refund(uuid, boolean, text), record_chargeback(text, text, jsonb) from public, anon, authenticated;
grant execute on function finish_refund(uuid, boolean, text), record_chargeback(text, text, jsonb) to service_role;
revoke execute on function save_service(uuid, text, text, text, text, text[], text, text, text, jsonb), admin_refund_order(uuid, text), decline_order(uuid, text),
  answer_cancellation(uuid, boolean), save_payout_account(text, text, text, text, text), admin_release_earnings(uuid) from public, anon;
grant execute on function save_service(uuid, text, text, text, text, text[], text, text, text, jsonb), admin_refund_order(uuid, text), decline_order(uuid, text),
  answer_cancellation(uuid, boolean), save_payout_account(text, text, text, text, text), admin_release_earnings(uuid) to authenticated;

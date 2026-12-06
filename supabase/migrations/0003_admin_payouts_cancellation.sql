-- Mylance: admin actions, payout details and cancellation requests.
-- Every admin action goes through a security-definer function that checks is_admin() and writes the audit log.

-- ---------- payouts: what the freelancer actually receives ----------
-- amount_minor stays the amount taken from the EUR balance. The transfer is filled in by an admin when it is sent:
-- fee (paid by the freelancer), the currency and amount received, the rate used and the payout service.
alter table payouts
  add column fee_minor bigint not null default 0 check (fee_minor >= 0),
  add column payout_currency char(3),
  add column payout_amount_minor bigint check (payout_amount_minor is null or payout_amount_minor > 0),
  add column fx_rate numeric(18, 8) check (fx_rate is null or fx_rate > 0),
  add column provider text not null default '',
  add column provider_ref text not null default '',
  add column note text not null default '' check (char_length(note) <= 500),
  add column reviewed_by uuid references profiles(id),
  add column paid_at timestamptz;

-- ---------- settings and contact messages readable by admins ----------
drop policy settings_read on platform_settings;
create policy settings_read on platform_settings for select using (key = 'fees' or is_admin());
create policy contact_admin_read on contact_messages for select using (is_admin());
grant select on contact_messages to authenticated;

-- ---------- helpers ----------
create function _require_admin() returns void language plpgsql stable security definer set search_path = public as $$
begin if not is_admin() then raise exception 'forbidden'; end if; end $$;

create function _audit(p_action text, p_entity text, p_entity_id text, p_detail jsonb default null) returns void
language sql security definer set search_path = public as $$
  insert into audit_logs (actor_id, action, entity, entity_id, detail) values (auth.uid(), p_action, p_entity, p_entity_id, p_detail)
$$;

-- ---------- admin actions ----------
create function admin_set_suspended(p_user uuid, p_suspended boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _require_admin();
  if p_user = auth.uid() then raise exception 'cannot_suspend_self'; end if;
  update profiles set suspended = p_suspended where id = p_user;
  if not found then raise exception 'not_found'; end if;
  perform _audit(case when p_suspended then 'user.suspend' else 'user.unsuspend' end, 'user', p_user::text);
end $$;

create function admin_moderate_service(p_service uuid, p_decision text) returns void
language plpgsql security definer set search_path = public as $$
declare s services;
begin
  perform _require_admin();
  if p_decision not in ('approved', 'rejected') then raise exception 'bad_decision'; end if;
  update services set moderation = p_decision,
         status = case when p_decision = 'rejected' then 'rejected' else status end
   where id = p_service returning * into s;
  if not found then raise exception 'not_found'; end if;
  insert into notifications (user_id, text, href)
  values (s.seller_id, 'Your service "' || s.title || '" was ' || p_decision, '/dashboard/services');
  perform _audit('service.' || p_decision, 'service', p_service::text);
end $$;

create function admin_review_payout(
  p_payout uuid, p_status text, p_fee bigint default 0, p_payout_currency text default null,
  p_payout_amount bigint default null, p_fx_rate numeric default null, p_provider text default '', p_ref text default '', p_note text default ''
) returns void
language plpgsql security definer set search_path = public as $$
declare po payouts;
begin
  perform _require_admin();
  if p_status not in ('paid', 'rejected') then raise exception 'bad_status'; end if;
  select * into po from payouts where id = p_payout for update;
  if not found or po.status <> 'pending' then raise exception 'not_pending'; end if;
  if p_status = 'paid' then
    if coalesce(p_fee, 0) < 0 or coalesce(p_fee, 0) >= po.amount_minor then raise exception 'bad_fee'; end if;
    if p_payout_currency is null or p_payout_currency !~ '^[A-Z]{3}$' then raise exception 'payout_currency_required'; end if;
    if p_payout_amount is null or p_payout_amount <= 0 then raise exception 'payout_amount_required'; end if;
  end if;
  update payouts set status = p_status, fee_minor = coalesce(p_fee, 0), payout_currency = p_payout_currency,
         payout_amount_minor = p_payout_amount, fx_rate = p_fx_rate, provider = coalesce(p_provider, ''),
         provider_ref = coalesce(p_ref, ''), note = left(coalesce(p_note, ''), 500), reviewed_by = auth.uid(),
         paid_at = case when p_status = 'paid' then now() end
   where id = po.id;
  insert into notifications (user_id, text, href)
  values (po.user_id, case when p_status = 'paid' then 'Your payout was sent' else 'Your payout request was declined' end, '/dashboard/earnings');
  perform _audit('payout.' || p_status, 'payout', po.id::text,
                 jsonb_build_object('fee_minor', p_fee, 'payout_currency', p_payout_currency, 'payout_amount_minor', p_payout_amount));
end $$;

create function admin_update_settings(p_client_bps int, p_freelancer_bps int, p_require_moderation boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _require_admin();
  if p_client_bps not between 0 and 10000 or p_freelancer_bps not between 0 and 10000 then raise exception 'bad_fee'; end if;
  update platform_settings set value = jsonb_build_object('client_fee_bps', p_client_bps, 'freelancer_fee_bps', p_freelancer_bps), updated_at = now() where key = 'fees';
  update platform_settings set value = jsonb_build_object('require', p_require_moderation), updated_at = now() where key = 'moderation';
  perform _audit('settings.update', 'settings', 'fees',
                 jsonb_build_object('client_fee_bps', p_client_bps, 'freelancer_fee_bps', p_freelancer_bps, 'require_moderation', p_require_moderation));
end $$;

create function admin_resolve_report(p_report uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform _require_admin();
  update reports set status = 'resolved' where id = p_report and status = 'open';
  if not found then raise exception 'not_found'; end if;
  perform _audit('report.resolve', 'report', p_report::text);
end $$;

-- Admins see every account's email (it lives in auth.users, which the app cannot read directly).
create function admin_list_users() returns table (
  id uuid, email text, username text, display_name text, is_client boolean, is_freelancer boolean,
  suspended boolean, is_admin boolean, created_at timestamptz
) language plpgsql stable security definer set search_path = public as $$
begin
  perform _require_admin();
  return query
    select p.id, u.email::text, p.username, p.display_name, p.is_client, p.is_freelancer, p.suspended,
           exists (select 1 from admin_users a where a.user_id = p.id), p.created_at
      from profiles p join auth.users u on u.id = p.id
     order by p.created_at desc;
end $$;

-- ---------- cancellation request (no state change; disputes stay the way to settle) ----------
create function request_cancellation(p_order uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare o orders; a text;
begin
  select * into o from orders where id = p_order;
  if not found then raise exception 'not_found'; end if;
  a := case when auth.uid() = o.client_id then 'client' when auth.uid() = o.freelancer_id then 'freelancer' end;
  if a is null or not is_active() then raise exception 'not_found'; end if;
  if o.status not in ('payment_confirmed', 'in_progress', 'delivered', 'revision_requested') then raise exception 'not_cancellable'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 10 then raise exception 'reason_too_short'; end if;
  insert into order_events (order_id, text) values (o.id, 'cancellation requested by ' || a || ': ' || btrim(p_reason));
  insert into notifications (user_id, text, href)
  values (case when a = 'client' then o.freelancer_id else o.client_id end,
          'Cancellation requested on "' || o.title || '"', '/dashboard/orders/' || o.id);
end $$;

-- ---------- who may call what ----------
revoke execute on function _require_admin(), _audit(text, text, text, jsonb) from public, anon, authenticated;
revoke execute on function admin_set_suspended(uuid, boolean), admin_moderate_service(uuid, text),
  admin_review_payout(uuid, text, bigint, text, bigint, numeric, text, text, text),
  admin_update_settings(int, int, boolean), admin_resolve_report(uuid), admin_list_users(),
  request_cancellation(uuid, text) from public, anon;
grant execute on function admin_set_suspended(uuid, boolean), admin_moderate_service(uuid, text),
  admin_review_payout(uuid, text, bigint, text, bigint, numeric, text, text, text),
  admin_update_settings(int, int, boolean), admin_resolve_report(uuid), admin_list_users(),
  request_cancellation(uuid, text) to authenticated;

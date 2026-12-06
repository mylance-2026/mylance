-- Mylance: automatic approval of deliveries, notification emails, realtime.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- ---------- automatic approval ----------
-- A delivered order that the client neither approves nor sends back for revision within
-- `auto_complete.days` days (default 3) is completed by the system, so the freelancer is not blocked.
insert into platform_settings (key, value) values ('auto_complete', '{"days":3}') on conflict (key) do nothing;
drop policy settings_read on platform_settings;
create policy settings_read on platform_settings for select using (key in ('fees', 'auto_complete') or is_admin());

create function auto_complete_orders() returns int language plpgsql security definer set search_path = public as $$
declare d int; n int := 0; r record;
begin
  select coalesce((value->>'days')::int, 3) into d from platform_settings where key = 'auto_complete';
  for r in
    select o.id from orders o
     where o.status = 'delivered'
       and (select max(created_at) from order_deliveries od where od.order_id = o.id) < now() - make_interval(days => d)
  loop
    perform _apply_transition(r.id, 'completed', 'system', 'approved automatically after ' || d || ' days without a reply');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function auto_complete_orders() from public, anon, authenticated;

create function admin_set_auto_complete_days(p_days int) returns void language plpgsql security definer set search_path = public as $$
begin
  perform _require_admin();
  if p_days not between 1 and 30 then raise exception 'bad_days'; end if;
  insert into platform_settings (key, value) values ('auto_complete', jsonb_build_object('days', p_days))
  on conflict (key) do update set value = excluded.value, updated_at = now();
  perform _audit('settings.auto_complete', 'settings', 'auto_complete', jsonb_build_object('days', p_days));
end $$;
revoke execute on function admin_set_auto_complete_days(int) from public, anon;
grant execute on function admin_set_auto_complete_days(int) to authenticated;

select cron.schedule('mylance-auto-complete', '15 * * * *', $$select public.auto_complete_orders()$$);

-- ---------- notification emails ----------
-- Each in-app notification can also go out by email from noreply@mylance.in. The site's
-- /api/notify sends the pending ones; this job calls it every minute. emailed_at makes it send once.
alter table notifications add column emailed_at timestamptz;
alter table notifications add column email_skipped boolean not null default false;
create index notifications_unsent_idx on notifications (created_at) where emailed_at is null and not email_skipped;
alter table profiles add column email_notifications boolean not null default true;
grant update (email_notifications) on profiles to authenticated;

select cron.schedule('mylance-notify-emails', '* * * * *',
  $$select net.http_post(url := 'https://mylance.in/api/notify', body := '{}'::jsonb, headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 20000)$$);

-- ---------- realtime ----------
-- New messages and notifications reach open pages at once (row level security still applies).
alter publication supabase_realtime add table messages, notifications;

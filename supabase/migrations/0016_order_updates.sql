-- Mylance: progress updates. While an order is being worked on, the freelancer posts how far they are,
-- what is done and what comes next; the client is told each time and follows it on the order page.
-- This changes nothing about payment: the freelancer is still paid only after the delivery is approved.

create table order_updates (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  percent int not null check (percent between 0 and 95),   -- the freelancer's own estimate; 100 is the delivery
  done text not null check (char_length(btrim(done)) between 5 and 2000),
  next text not null default '' check (char_length(next) <= 1000),
  created_at timestamptz not null default now()
);
create index order_updates_order_idx on order_updates (order_id, created_at);

-- Only readable through the API: updates are written by the function below and can never be edited
-- or removed, so they can be relied on if there is a dispute.
revoke all on order_updates from anon, authenticated;
grant select on order_updates to authenticated;
alter table order_updates enable row level security;
create policy order_updates_read on order_updates for select using (is_order_party(order_id));

create function post_order_update(p_order uuid, p_percent int, p_done text, p_next text default '') returns uuid
language plpgsql security definer set search_path = public as $$
declare o orders; new_id uuid;
begin
  select * into o from orders where id = p_order for update;
  if not found or auth.uid() is null or auth.uid() not in (o.client_id, o.freelancer_id) then raise exception 'not_found'; end if;
  if auth.uid() <> o.freelancer_id then raise exception 'forbidden'; end if;
  if not is_active() then raise exception 'suspended'; end if;
  if o.status not in ('in_progress', 'revision_requested') then raise exception 'not_in_progress'; end if;
  if char_length(btrim(coalesce(p_done, ''))) < 5 then raise exception 'update_too_short'; end if;
  if (select count(*) from order_updates where order_id = o.id and created_at > now() - interval '1 day') >= 10 then raise exception 'rate_limited'; end if;
  insert into order_updates (order_id, percent, done, next) values (o.id, p_percent, btrim(p_done), btrim(coalesce(p_next, ''))) returning id into new_id;
  insert into notifications (user_id, text, href)
  values (o.client_id, 'Progress on "' || o.title || '": ' || p_percent || '% done', '/dashboard/orders/' || o.id);
  return new_id;
end $$;
revoke execute on function post_order_update(uuid, int, text, text) from public, anon;
grant execute on function post_order_update(uuid, int, text, text) to authenticated;

-- A freelancer who has been silent for 2 days on work in progress is reminded, at most every 2 days.
-- Keep the 2 days in step with UPDATE_EVERY_DAYS in src/lib/domain/order-progress.ts.
create function remind_order_updates() returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into notifications (user_id, text, href)
  select o.freelancer_id, 'Your client is waiting for news on "' || o.title || '". Post a progress update.', '/dashboard/orders/' || o.id
    from orders o
   where o.status in ('in_progress', 'revision_requested')
     and greatest((select max(created_at) from order_events e where e.order_id = o.id),
                  (select max(created_at) from order_updates u where u.order_id = o.id))
         between now() - interval '30 days' and now() - interval '2 days'
     and not exists (select 1 from notifications x where x.user_id = o.freelancer_id and x.href = '/dashboard/orders/' || o.id
                      and x.text like 'Your client is waiting for news on %' and x.created_at > now() - interval '2 days');
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function remind_order_updates() from public, anon, authenticated;

select cron.schedule('mylance-remind-updates', '40 * * * *', $$select public.remind_order_updates()$$);

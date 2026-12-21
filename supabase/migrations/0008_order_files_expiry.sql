-- Mylance: order files are shared by both sides while an order is active, and deleted 7 days after it ends.

alter table orders add column closed_at timestamptz;
update orders set closed_at = updated_at where status in ('completed', 'cancelled', 'refunded');

-- How long files stay after the order ends. Keep in step with ORDER_FILE_DAYS in src/lib/domain/order-files.ts.
create function order_files_keep() returns interval language sql immutable set search_path = public as $$ select interval '7 days' $$;

create function orders_set_closed_at() returns trigger language plpgsql set search_path = public as $$
begin
  if new.status is distinct from old.status then
    new.closed_at := case when new.status in ('completed', 'cancelled', 'refunded') then now() end;
  end if;
  return new;
end $$;
create trigger orders_closed_at before update of status on orders for each row execute function orders_set_closed_at();

-- ---------- who may add files, and how much ----------
-- Only on a paid order that is still open. 200 MB and 200 files per order, so one order cannot fill the shared storage.
create function can_add_order_file(p_order uuid) returns boolean language sql stable security definer set search_path = public as $$
  select is_active() and is_order_party(p_order)
     and exists (select 1 from orders where id = p_order
                  and status in ('payment_confirmed', 'in_progress', 'delivered', 'revision_requested', 'disputed'))
$$;
create function order_storage_left(p_order uuid) returns bigint language sql stable security definer set search_path = public as $$
  select case when is_order_party(p_order) and count(*) < 200 then 209715200 - coalesce(sum((metadata->>'size')::bigint), 0)::bigint else 0 end
    from storage.objects where bucket_id = 'order-files' and name like p_order::text || '/%'
$$;
revoke execute on function can_add_order_file(uuid), order_storage_left(uuid) from public, anon;
grant execute on function can_add_order_file(uuid), order_storage_left(uuid) to authenticated;

drop policy order_files_storage_insert on storage.objects;
create policy order_files_storage_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'order-files' and public.can_add_order_file(((storage.foldername(name))[1])::uuid)
              and public.order_storage_left(((storage.foldername(name))[1])::uuid) > 0);
drop policy order_files_insert on order_files;
create policy order_files_insert on order_files for insert with check (
  uploader_id = auth.uid() and can_add_order_file(order_id) and path like order_id::text || '/%');

create trigger rl_order_files_day before insert on order_files
  for each row execute function _rate_limit('uploader_id', '200', '1 day');

-- ---------- telling both sides ----------
-- A new file notifies the other side, at most once every 15 minutes per order.
create function notify_order_file() returns trigger language plpgsql security definer set search_path = public as $$
declare o orders; other uuid; t text;
begin
  select * into o from orders where id = new.order_id;
  if new.uploader_id not in (o.client_id, o.freelancer_id) then return new; end if;
  other := case when new.uploader_id = o.client_id then o.freelancer_id else o.client_id end;
  t := 'New files on "' || o.title || '"';
  if not exists (select 1 from notifications where user_id = other and text = t and href = '/dashboard/orders/' || o.id
                    and created_at > now() - interval '15 minutes') then
    insert into notifications (user_id, text, href) values (other, t, '/dashboard/orders/' || o.id);
  end if;
  return new;
end $$;
create trigger order_files_notify after insert on order_files for each row execute function notify_order_file();

-- When an order with files ends, both sides are told the day the files go.
create function notify_files_expiry() returns trigger language plpgsql security definer set search_path = public as $$
declare t text;
begin
  if old.closed_at is null and new.closed_at is not null and exists (select 1 from order_files where order_id = new.id) then
    t := 'Files on "' || new.title || '" will be deleted on ' || to_char(new.closed_at + order_files_keep(), 'FMDD FMMonth YYYY') || '. Download what you want to keep.';
    insert into notifications (user_id, text, href) values
      (new.client_id, t, '/dashboard/orders/' || new.id), (new.freelancer_id, t, '/dashboard/orders/' || new.id);
  end if;
  return new;
end $$;
create trigger orders_files_expiry after update of status on orders for each row execute function notify_files_expiry();

-- ---------- deletion ----------
-- The files themselves must be removed through the Storage API, so the site's /api/order-files/cleanup does it:
-- it asks for the due paths, removes them, then clears the list. Server only.
create function due_order_files(p_limit int default 100) returns setof text language sql stable security definer set search_path = public as $$
  select f.name from storage.objects f join orders o on o.id::text = split_part(f.name, '/', 1)
   where f.bucket_id = 'order-files' and o.closed_at <= now() - order_files_keep()
   order by f.created_at limit p_limit
$$;
create function clear_deleted_order_files() returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  delete from order_files x using orders o
   where o.id = x.order_id and o.closed_at <= now() - order_files_keep()
     and not exists (select 1 from storage.objects f where f.bucket_id = 'order-files' and f.name = x.path);
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function due_order_files(int), clear_deleted_order_files() from public, anon, authenticated;
grant execute on function due_order_files(int), clear_deleted_order_files() to service_role;
revoke execute on function orders_set_closed_at(), notify_order_file(), notify_files_expiry() from public, anon, authenticated;

select cron.schedule('mylance-order-files-cleanup', '25 * * * *',
  $$select net.http_post(url := 'https://mylance.in/api/order-files/cleanup', body := '{}'::jsonb, headers := '{"Content-Type":"application/json"}'::jsonb, timeout_milliseconds := 30000)$$);

-- ---------- read markers ----------
-- The site saves "read" with an upsert, which needs update rights on every column it sends; without them
-- opened conversations stayed unread. Row level security still limits each person to their own rows.
grant update (conversation_id, user_id) on conversation_reads to authenticated;

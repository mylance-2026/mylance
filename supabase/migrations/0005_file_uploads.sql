-- Mylance: file uploads.
-- public-images (public bucket): profile photos, service covers, portfolio images, under <user id>/...
-- order-files (private bucket): delivery files, under <order id>/..., readable only by the order's client,
-- freelancer and admins, through short-lived signed links.

alter table profiles add column avatar_url text not null default '' check (avatar_url = '' or avatar_url ~* '^https://');
alter table services add column cover_url text not null default '' check (cover_url = '' or cover_url ~* '^https://');
alter table portfolio_items add column image_url text not null default '' check (image_url = '' or image_url ~* '^https://');
grant update (avatar_url) on profiles to authenticated;
grant insert (cover_url), update (cover_url) on services to authenticated;
grant insert (image_url), update (image_url) on portfolio_items to authenticated;

create table order_files (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  uploader_id uuid not null references profiles(id),
  path text not null unique,
  name text not null check (char_length(name) between 1 and 200),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 26214400),
  created_at timestamptz not null default now()
);
create index order_files_order_idx on order_files (order_id, created_at);

create function is_order_party(p_order uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from orders where id = p_order and (client_id = auth.uid() or freelancer_id = auth.uid())) or is_admin() $$;

alter table order_files enable row level security;
create policy order_files_read on order_files for select using (is_order_party(order_id));
create policy order_files_insert on order_files for insert with check (
  uploader_id = auth.uid() and is_active() and is_order_party(order_id) and path like order_id::text || '/%');
grant select, insert (order_id, uploader_id, path, name, size_bytes) on order_files to authenticated;
grant execute on function is_order_party(uuid) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('public-images', 'public-images', true, 5242880, array['image/png', 'image/jpeg', 'image/webp']),
  ('order-files', 'order-files', false, 26214400, null)
on conflict (id) do nothing;

-- public-images: anyone can view; a signed-in, active user writes only inside their own folder.
create policy public_images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'public-images' and (storage.foldername(name))[1] = auth.uid()::text and public.is_active());
create policy public_images_update on storage.objects for update to authenticated
  using (bucket_id = 'public-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy public_images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'public-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- order-files: only the order's client and freelancer (and admins) can upload or read.
create policy order_files_storage_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'order-files' and public.is_active() and public.is_order_party(((storage.foldername(name))[1])::uuid));
create policy order_files_storage_read on storage.objects for select to authenticated
  using (bucket_id = 'order-files' and public.is_order_party(((storage.foldername(name))[1])::uuid));

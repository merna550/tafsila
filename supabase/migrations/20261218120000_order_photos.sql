-- Order photos (issue #436, SRS FR-WS-17, ADR-436): up to 6 photos per order in a private bucket with owner-only policies.
-- Rule: the database refuses cross-user access even if the API has a bug. Files are removed by the API (Storage forbids deleting
-- storage.objects rows from SQL), on order delete, on photo delete and on account removal (STORAGE_BUCKETS).

alter table public.orders
  add column photo_paths text[] not null default '{}' check (cardinality(photo_paths) <= 6);

-- Hosted environments need the row (supabase/config.toml only creates it locally). HEIC is converted to JPEG in the browser.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('order-photos', 'order-photos', false, 10485760, '{image/jpeg,image/png,image/webp}')
on conflict (id) do nothing;

-- Objects live at <workshop owner id>/<order id>/<n>.<ext>: the first folder is the owner, the second one of that owner's orders,
-- and the caller must act for that workshop (ADR-410: private.workshop_owner_ids, never auth.uid() directly).
create policy order_photos_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'order-photos'
    and exists (
      select 1 from public.orders o
      where o.id::text = split_part(name, '/', 2)
        and o.owner_id::text = split_part(name, '/', 1)
        and o.owner_id = any (((select private.workshop_owner_ids('orders'))::uuid[]))
    )
  );
create policy order_photos_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'order-photos'
    and exists (
      select 1 from public.orders o
      where o.id::text = split_part(name, '/', 2)
        and o.owner_id::text = split_part(name, '/', 1)
        and o.owner_id = any (((select private.workshop_owner_ids('orders'))::uuid[]))
    )
  );
create policy order_photos_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'order-photos'
    and exists (
      select 1 from public.orders o
      where o.id::text = split_part(name, '/', 2)
        and o.owner_id::text = split_part(name, '/', 1)
        and o.owner_id = any (((select private.workshop_owner_ids('orders'))::uuid[]))
    )
  );

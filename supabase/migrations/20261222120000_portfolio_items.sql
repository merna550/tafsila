-- Portfolio (issue #439, SRS FR-WS-17, ADR-439): up to 24 photos a workshop shows on its public card. An item holds only the
-- photo path, a caption and (when it came from a delivered order) the order id, which no public read returns. The owner must
-- confirm that no face shows or the client agreed before a photo is added (`confirmed`, always true).
-- Every portfolio photo is its own object at `order-photos/<owner>/portfolio/<uuid>.<ext>`: an upload, or a copy of a delivered
-- order's photo made by the API, so the public URL shows no order id and the item outlives the order's photo. The API removes the
-- object with the item (Storage forbids deleting storage.objects from SQL) and account removal empties the owner's folder.

create table public.portfolio_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  order_id uuid,
  photo_path text not null check (char_length(photo_path) between 1 and 200 and photo_path like owner_id::text || '/portfolio/%'),
  caption text not null default '' check (char_length(caption) <= 120),
  position integer not null check (position >= 0),
  confirmed boolean not null check (confirmed),
  created_at timestamptz not null default now(),
  constraint portfolio_items_one_path unique (owner_id, photo_path),
  -- An item from an order points at an order of the same owner (it cannot be forged; a null order_id skips the check).
  -- Deleting the order keeps the item, which owns its photo copy, and clears the link.
  foreign key (order_id, owner_id) references public.orders (id, owner_id) on delete set null (order_id)
);
create index portfolio_items_owner_idx on public.portfolio_items (owner_id, position);

-- ------------------------------------------------------------ limit (24 per workshop)
/** Refuses the 25th item of a workshop; the advisory lock keeps two parallel inserts from both passing. */
create function private.guard_portfolio_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtext('portfolio:' || new.owner_id::text));
  if (select count(*) from public.portfolio_items where owner_id = new.owner_id) >= 24 then
    raise exception 'PORTFOLIO_LIMIT' using errcode = '53400';
  end if;
  return new;
end;
$$;
create trigger portfolio_items_limit before insert on public.portfolio_items
  for each row execute function private.guard_portfolio_limit();

-- ------------------------------------------------------------ access
-- Needs the `profile` permission, like the profile itself. Nobody updates a row: reordering rewrites `position` only.
alter table public.portfolio_items enable row level security;
revoke all on public.portfolio_items from anon, authenticated;
grant select, insert, delete on public.portfolio_items to authenticated;
grant update (position) on public.portfolio_items to authenticated;

create policy portfolio_items_select on public.portfolio_items for select to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('profile'))::uuid[])));
create policy portfolio_items_insert on public.portfolio_items for insert to authenticated
  with check (owner_id = any (((select private.workshop_owner_ids('profile'))::uuid[])));
create policy portfolio_items_update on public.portfolio_items for update to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('profile'))::uuid[])))
  with check (owner_id = any (((select private.workshop_owner_ids('profile'))::uuid[])));
create policy portfolio_items_delete on public.portfolio_items for delete to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('profile'))::uuid[])));

-- ------------------------------------------------------------ public read (no account)
/**
 * The portfolio of a workshop whose request link is on: id, photo path and caption only (no order id, no client). The API
 * calls it as `api_app` and signs each path; there is no anonymous table access.
 */
create function private.public_portfolio(p_slug text)
returns table (id uuid, photo_path text, caption text)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.photo_path, i.caption
  from public.portfolio_items i
  join public.workshop_profiles w on w.owner_id = i.owner_id
  where w.slug = p_slug and w.request_link_enabled
  order by i.position, i.created_at;
$$;

-- Private functions stay closed to users and anon (only the API's own role and the service role call them).
revoke all on function private.guard_portfolio_limit() from public, anon, authenticated;
revoke all on function private.public_portfolio(text) from public, anon, authenticated;
grant execute on function private.guard_portfolio_limit(), private.public_portfolio(text) to api_app, service_role;

-- ------------------------------------------------------------ storage: the portfolio folder of order-photos
-- Objects live at <workshop owner id>/portfolio/<uuid>.<ext>: the first folder is the owner (the caller must act for that
-- workshop with the `profile` permission, never auth.uid() directly) and the second is the literal `portfolio`. The order
-- policies of #436 are untouched; they match the order folder only.
create policy portfolio_photos_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'order-photos'
    and split_part(name, '/', 2) = 'portfolio'
    and split_part(name, '/', 1) = any (((select private.workshop_owner_ids('profile'))::text[]))
  );
create policy portfolio_photos_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'order-photos'
    and split_part(name, '/', 2) = 'portfolio'
    and split_part(name, '/', 1) = any (((select private.workshop_owner_ids('profile'))::text[]))
    and name ~ '^[0-9a-f-]{36}/portfolio/[0-9a-f-]{36}\.(jpg|png|webp)$'
  );
create policy portfolio_photos_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'order-photos'
    and split_part(name, '/', 2) = 'portfolio'
    and split_part(name, '/', 1) = any (((select private.workshop_owner_ids('profile'))::text[]))
  );

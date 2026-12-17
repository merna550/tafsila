-- Fit corrections (issue #445, SRS FR-WS-21, FR-WS-22, ADR-445): what was pinned at the fitting, kept as measurement deltas.
-- Geometry never changes here (ADR-002): applying turns the deltas into a new measurement set and a new pattern version
-- through the API, and the engine redraws. Rows are the workshop's records; the order's photos folder holds the fitting photos.

-- Where a measurement set came from (informational; the API writes `fitting` when a fitting makes the set).
alter table public.measurement_sets
  add column source text not null default 'manual' check (source in ('manual', 'chart', 'fitting', 'import'));

-- Two fitting photos per order (front and back) in the private order-photos bucket, under <owner>/<order>/fit/. The #436 storage
-- policies already cover this folder (they read the first two path parts). The check accepts only the exact path of this order.
alter table public.orders
  add column fit_front_path text,
  add column fit_back_path text,
  add constraint orders_fit_front_path_shape check (
    fit_front_path is null
    or fit_front_path ~ ('^' || owner_id::text || '/' || id::text || '/fit/front\.(jpg|png|webp)$')
  ),
  add constraint orders_fit_back_path_shape check (
    fit_back_path is null
    or fit_back_path ~ ('^' || owner_id::text || '/' || id::text || '/fit/back\.(jpg|png|webp)$')
  );

create table public.fit_corrections (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  owner_id uuid not null,
  -- The mark number on the mannequin, 1-based, in the order the rows are listed.
  position smallint not null check (position between 1 and 18),
  -- A key of the measurements contract (SRS section 6.2).
  measurement_key text not null check (measurement_key in (
    'bust', 'highBust', 'underBust', 'waist', 'hip', 'neck', 'shoulderWidth', 'bustPointDistance', 'bustHeight',
    'armLength', 'upperArm', 'wrist', 'height', 'backLength', 'frontLength', 'hipDepth', 'waistToKnee', 'waistToFloor'
  )),
  -- Millimetres, signed (negative = smaller), never zero, at most 20 cm either way.
  delta_mm integer not null check (delta_mm between -200 and 200 and delta_mm <> 0),
  note text check (char_length(note) between 1 and 200),
  -- The version this correction produced; null while it is only noted.
  applied_version_id uuid,
  created_at timestamptz not null default now(),
  foreign key (order_id, owner_id) references public.orders (id, owner_id) on delete cascade,
  foreign key (applied_version_id, owner_id) references public.pattern_versions (id, owner_id)
    on delete set null (applied_version_id)
);
-- One pending correction per measurement and order; applied ones stay as history (the hint reads them).
create unique index fit_corrections_pending_key_idx on public.fit_corrections (order_id, measurement_key)
  where applied_version_id is null;
create index fit_corrections_order_idx on public.fit_corrections (order_id, position);
create index fit_corrections_owner_idx on public.fit_corrections (owner_id);

alter table public.fit_corrections enable row level security;
revoke all on public.fit_corrections from anon, authenticated;
grant select, insert, update, delete on public.fit_corrections to authenticated;
create policy fit_corrections_select on public.fit_corrections for select to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('orders'))::uuid[])));
create policy fit_corrections_insert on public.fit_corrections for insert to authenticated
  with check (owner_id = any (((select private.workshop_owner_ids('orders'))::uuid[])));
create policy fit_corrections_update on public.fit_corrections for update to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('orders'))::uuid[])))
  with check (owner_id = any (((select private.workshop_owner_ids('orders'))::uuid[])));
create policy fit_corrections_delete on public.fit_corrections for delete to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('orders'))::uuid[])));

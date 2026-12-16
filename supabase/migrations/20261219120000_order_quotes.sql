-- Pricing (issue #446, SRS FR-WS-23, FR-WS-24, ADR-446): the workshop prices a piece from its real cost.
-- `order_quotes` holds one cost build-up per order (last save wins); `price_templates` are named sets of lines.
-- Money rules: integer piastres, quantities in milli-units, margin is a markup on cost. Both tables need the `money`
-- permission. The order's price changes through the normal order update, which now also writes a `price` event.

create table public.order_quotes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  owner_id uuid not null,
  -- The priced lines (kind, label, quantityMilli, unitPiastres, totalPiastres), validated by the API.
  lines jsonb not null check (jsonb_typeof(lines) = 'array'),
  overhead_percent integer not null check (overhead_percent between 0 and 100),
  cost_piastres integer not null check (cost_piastres between 0 and 1000000000),
  margin_percent integer not null check (margin_percent between 0 and 500),
  suggested_piastres integer not null check (suggested_piastres between 0 and 1000000000),
  final_piastres integer not null check (final_piastres between 0 and 1000000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint order_quotes_one_per_order unique (order_id),
  -- A quote belongs to an order of the same owner; deleting the order removes it.
  foreign key (order_id, owner_id) references public.orders (id, owner_id) on delete cascade
);
create index order_quotes_owner_idx on public.order_quotes (owner_id);

create table public.price_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  garment_type text check (char_length(garment_type) between 1 and 60),
  lines jsonb not null check (jsonb_typeof(lines) = 'array'),
  margin_percent integer not null check (margin_percent between 0 and 500),
  created_at timestamptz not null default now()
);
create index price_templates_owner_idx on public.price_templates (owner_id, created_at);

-- ------------------------------------------------------------ access
alter table public.order_quotes enable row level security;
alter table public.price_templates enable row level security;
revoke all on public.order_quotes, public.price_templates from anon, authenticated;
grant select, insert, update on public.order_quotes to authenticated;
grant select, insert, delete on public.price_templates to authenticated;

create policy order_quotes_select on public.order_quotes for select to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('money'))::uuid[])));
create policy order_quotes_insert on public.order_quotes for insert to authenticated
  with check (owner_id = any (((select private.workshop_owner_ids('money'))::uuid[])));
create policy order_quotes_update on public.order_quotes for update to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('money'))::uuid[])))
  with check (owner_id = any (((select private.workshop_owner_ids('money'))::uuid[])));

create policy price_templates_select on public.price_templates for select to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('money'))::uuid[])));
create policy price_templates_insert on public.price_templates for insert to authenticated
  with check (owner_id = any (((select private.workshop_owner_ids('money'))::uuid[])));
create policy price_templates_delete on public.price_templates for delete to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('money'))::uuid[])));

-- ------------------------------------------------------------ price history
-- A new kind of order event: the price changed (by an edit or by applying a quote).
alter table public.order_events drop constraint order_events_kind_check;
alter table public.order_events add constraint order_events_kind_check check (kind in (
  'created', 'stage', 'payment', 'payment_void', 'approval_sent', 'approval_opened',
  'approval_note', 'approval_approved', 'fitting', 'message', 'price'
));

/** Writes `created` on insert, a `stage` event when the stage changes and a `price` event (from, to) when the price changes. */
create or replace function private.log_order_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_events (order_id, owner_id, kind, to_stage, actor_id)
    values (new.id, new.owner_id, 'created', new.stage, auth.uid());
    return null;
  end if;
  if old.stage is distinct from new.stage then
    insert into public.order_events (order_id, owner_id, kind, from_stage, to_stage, actor_id)
    values (new.id, new.owner_id, 'stage', old.stage, new.stage, auth.uid());
  end if;
  if old.price_piastres is distinct from new.price_piastres then
    insert into public.order_events (order_id, owner_id, kind, actor_id, data)
    values (new.id, new.owner_id, 'price', auth.uid(), jsonb_build_object(
      'fromPiastres', old.price_piastres, 'toPiastres', new.price_piastres));
  end if;
  return null;
end;
$$;

drop trigger orders_log_event on public.orders;
create trigger orders_log_event after insert or update of stage, price_piastres on public.orders
  for each row execute function private.log_order_event();

-- create or replace keeps the grants of the function (closed to users, open to the API role).
revoke all on function private.log_order_event() from public, anon, authenticated;
grant execute on function private.log_order_event() to api_app, service_role;

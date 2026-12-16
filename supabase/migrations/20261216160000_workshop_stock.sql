-- Fabric stock (issue #432, SRS FR-WS-25, ADR-432): what the workshop holds of fabric, lining and accessories.
-- `stock_items.quantity` is never written by a user (no column grant): it is the sum of the item's movements, kept by a
-- trigger in the same transaction. A row lock queues parallel uses, so the quantity can never go below 0.

create table public.stock_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('fabric', 'lining', 'accessory')),
  name text not null check (char_length(name) between 1 and 120),
  colour text check (char_length(colour) between 1 and 60),
  width_cm integer check (width_cm between 1 and 1000),
  unit text not null check (unit in ('cm', 'piece')),
  quantity integer not null default 0 check (quantity >= 0),
  cost_piastres integer check (cost_piastres between 0 and 1000000000),
  location text check (char_length(location) between 1 and 120),
  low_at integer check (low_at between 0 and 100000000),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id)
);
create index stock_items_owner_idx on public.stock_items (owner_id, kind, name);

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null,
  owner_id uuid not null,
  kind text not null check (kind in ('purchase', 'use', 'adjust')),
  quantity integer not null,
  order_id uuid,
  cost_piastres integer check (cost_piastres between 0 and 1000000000),
  note text check (char_length(note) between 1 and 300),
  at timestamptz not null default now(),
  by uuid references public.profiles (id) on delete set null,
  constraint stock_movements_sign check (
    (kind = 'purchase' and quantity > 0)
    or (kind = 'use' and quantity < 0)
    or (kind = 'adjust' and quantity <> 0 and note is not null)
  ),
  -- A movement belongs to an item of the same owner; an item with movements cannot be deleted (archive it instead).
  foreign key (item_id, owner_id) references public.stock_items (id, owner_id) on delete restrict,
  -- A use can only name an order of the same owner. Deleting the order keeps the history and only clears the link.
  foreign key (order_id, owner_id) references public.orders (id, owner_id) on delete set null (order_id)
);
create index stock_movements_item_idx on public.stock_movements (item_id, at desc);
create index stock_movements_order_idx on public.stock_movements (order_id) where order_id is not null;

-- ------------------------------------------------------------ access
-- Items: read, create, edit (never the quantity) and delete. Movements: read and insert only. There is no update or
-- delete grant on movements, so a movement can never change; `at` and `by` are stamped by the trigger.
alter table public.stock_items enable row level security;
alter table public.stock_movements enable row level security;
revoke all on public.stock_items, public.stock_movements from anon, authenticated;
grant select, delete on public.stock_items to authenticated;
-- Insert is granted on every column because Drizzle lists them all (DEFAULT for the ones it does not set); the
-- quantity guard and the movement trigger below fix the columns a user must not choose.
grant insert on public.stock_items to authenticated;
grant update (kind, name, colour, width_cm, unit, cost_piastres, location, low_at, archived_at, updated_at)
  on public.stock_items to authenticated;
grant select on public.stock_movements to authenticated;
grant insert on public.stock_movements to authenticated;

create policy stock_items_select on public.stock_items for select to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('stock'))::uuid[])));
create policy stock_items_insert on public.stock_items for insert to authenticated
  with check (owner_id = any (((select private.workshop_owner_ids('stock'))::uuid[])));
create policy stock_items_update on public.stock_items for update to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('stock'))::uuid[])))
  with check (owner_id = any (((select private.workshop_owner_ids('stock'))::uuid[])));
create policy stock_items_delete on public.stock_items for delete to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('stock'))::uuid[])));
create policy stock_movements_select on public.stock_movements for select to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('stock'))::uuid[])));
create policy stock_movements_insert on public.stock_movements for insert to authenticated
  with check (owner_id = any (((select private.workshop_owner_ids('stock'))::uuid[])));

-- ------------------------------------------------------------ quantity follows the movements
/**
 * Before a movement is stored: locks the item row (parallel movements queue up), refuses an archived item, refuses a
 * quantity below 0, stores the new quantity (and the unit cost of a purchase) on the item and stamps who and when.
 */
create function private.apply_stock_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_quantity integer;
  v_archived timestamptz;
begin
  select quantity, archived_at into v_quantity, v_archived
  from public.stock_items where id = new.item_id and owner_id = new.owner_id for update;
  if not found then
    raise exception 'STOCK_ITEM_NOT_FOUND' using errcode = '23503';
  end if;
  if v_archived is not null then
    raise exception 'STOCK_ITEM_ARCHIVED' using errcode = '23514';
  end if;
  if v_quantity + new.quantity < 0 then
    raise exception 'STOCK_NOT_ENOUGH' using errcode = '23514', detail = 'The item holds less than the movement takes';
  end if;
  update public.stock_items
  set quantity = v_quantity + new.quantity,
    cost_piastres = case when new.kind = 'purchase' and new.cost_piastres is not null
      then new.cost_piastres else cost_piastres end,
    updated_at = now()
  where id = new.item_id;
  new.at := now();
  new.by := auth.uid();
  return new;
end;
$$;

create trigger stock_movements_apply before insert on public.stock_movements
  for each row execute function private.apply_stock_movement();

/** Refuses a direct change of `stock_items.quantity`: only the movements trigger (trigger depth 2) may write it. */
create function private.guard_stock_quantity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if pg_trigger_depth() < 2
    and new.quantity is distinct from (case when tg_op = 'INSERT' then 0 else old.quantity end) then
    raise exception 'quantity is the sum of the stock movements; record a movement instead' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger stock_items_guard_quantity before insert or update on public.stock_items
  for each row execute function private.guard_stock_quantity();

-- Private functions stay closed to users and anon.
revoke all on function private.apply_stock_movement() from public, anon, authenticated;
revoke all on function private.guard_stock_quantity() from public, anon, authenticated;
grant execute on function private.apply_stock_movement(), private.guard_stock_quantity() to api_app, service_role;

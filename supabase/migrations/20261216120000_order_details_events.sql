-- Order details and stage history (issue #427, SRS FR-WS-05, FR-WS-06): a per-workshop order number, garment and
-- notes, the next appointment, links to a design / pattern version / measurement set, and the append-only
-- `order_events` history written only by triggers.

-- Composite keys the new foreign keys need (designs, clients and pattern_versions already have one).
alter table public.orders add constraint orders_id_owner_key unique (id, owner_id);
alter table public.measurement_sets add constraint measurement_sets_id_owner_key unique (id, owner_id);

alter table public.orders
  add column number integer,
  add column garment_type text check (char_length(garment_type) between 1 and 60),
  add column fabric_note text check (char_length(fabric_note) between 1 and 200),
  add column lining_note text check (char_length(lining_note) between 1 and 200),
  add column next_appointment_at timestamptz,
  add column next_appointment_kind text check (next_appointment_kind in ('measuring', 'fitting', 'delivery')),
  add column design_id uuid,
  add column pattern_version_id uuid,
  add column measurement_set_id uuid,
  add constraint orders_appointment_pair check ((next_appointment_at is null) = (next_appointment_kind is null)),
  -- PG 15+ column list: only the link is cleared, owner_id stays (a plain SET NULL would null owner_id and fail).
  add constraint orders_design_fk foreign key (design_id, owner_id)
    references public.designs (id, owner_id) on delete set null (design_id),
  add constraint orders_pattern_version_fk foreign key (pattern_version_id, owner_id)
    references public.pattern_versions (id, owner_id) on delete set null (pattern_version_id),
  add constraint orders_measurement_set_fk foreign key (measurement_set_id, owner_id)
    references public.measurement_sets (id, owner_id) on delete set null (measurement_set_id);

create index orders_owner_appointment_idx on public.orders (owner_id, next_appointment_at)
  where next_appointment_at is not null;

-- ------------------------------------------------------------ order numbers
-- A private counter per workshop: the row lock serialises parallel creates, and a deleted number is never reused.
create table private.order_counters (
  owner_id uuid primary key references public.profiles (id) on delete cascade,
  last_number integer not null
);
revoke all on private.order_counters from public, anon, authenticated;

-- Existing orders are numbered by creation time, from 1001.
update public.orders o
set number = n.number
from (
  select id, 1000 + row_number() over (partition by owner_id order by created_at, id) as number
  from public.orders
) n
where n.id = o.id;

insert into private.order_counters (owner_id, last_number)
select owner_id, max(number) from public.orders group by owner_id;

alter table public.orders alter column number set not null;
alter table public.orders add constraint orders_owner_number_key unique (owner_id, number);

/** Gives a new order the next number of its workshop; a number sent by the client is overwritten. */
create function private.assign_order_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into private.order_counters as c (owner_id, last_number)
  values (new.owner_id, 1001)
  on conflict (owner_id) do update set last_number = c.last_number + 1
  returning c.last_number into new.number;
  return new;
end;
$$;

/** An order keeps its number for life. */
create function private.keep_order_number()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.number := old.number;
  return new;
end;
$$;

create trigger orders_assign_number before insert on public.orders
  for each row execute function private.assign_order_number();
create trigger orders_keep_number before update on public.orders
  for each row execute function private.keep_order_number();

-- ------------------------------------------------------------- order_events
create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  owner_id uuid not null,
  kind text not null check (kind in (
    'created', 'stage', 'payment', 'payment_void', 'approval_sent', 'approval_opened',
    'approval_note', 'approval_approved', 'fitting', 'message'
  )),
  from_stage text check (from_stage in ('waiting_deposit', 'measuring', 'sewing', 'fitting', 'ready', 'delivered')),
  to_stage text check (to_stage in ('waiting_deposit', 'measuring', 'sewing', 'fitting', 'ready', 'delivered')),
  actor_id uuid references public.profiles (id) on delete set null,
  data jsonb not null default '{}' check (jsonb_typeof(data) = 'object'),
  at timestamptz not null default now(),
  constraint order_events_stage_pair check (kind <> 'stage' or (from_stage is not null and to_stage is not null)),
  foreign key (order_id, owner_id) references public.orders (id, owner_id) on delete cascade
);
create index order_events_order_at_idx on public.order_events (order_id, at);

-- Append-only: users can read, never write. Only the definer trigger below (and later definer functions) insert.
alter table public.order_events enable row level security;
revoke all on public.order_events from anon, authenticated;
grant select on public.order_events to authenticated;
create policy order_events_select on public.order_events for select to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('orders'))::uuid[])));

/** Writes the `created` event on insert and a `stage` event when the stage changes; actor is the caller (null for seed). */
create function private.log_order_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_events (order_id, owner_id, kind, to_stage, actor_id)
    values (new.id, new.owner_id, 'created', new.stage, auth.uid());
  elsif old.stage is distinct from new.stage then
    insert into public.order_events (order_id, owner_id, kind, from_stage, to_stage, actor_id)
    values (new.id, new.owner_id, 'stage', old.stage, new.stage, auth.uid());
  end if;
  return null;
end;
$$;

create trigger orders_log_event after insert or update of stage on public.orders
  for each row execute function private.log_order_event();

-- One `created` event per existing order (no invented stage history).
insert into public.order_events (order_id, owner_id, kind, to_stage, at)
select id, owner_id, 'created', stage, created_at from public.orders;

-- The #424 guard was a one-time loop: close the new private functions to users and anon.
revoke all on function private.assign_order_number() from public, anon, authenticated;
revoke all on function private.keep_order_number() from public, anon, authenticated;
revoke all on function private.log_order_event() from public, anon, authenticated;
grant execute on function private.assign_order_number(), private.keep_order_number(), private.log_order_event()
  to api_app, service_role;

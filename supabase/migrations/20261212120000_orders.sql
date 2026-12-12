-- Orders (issue #417, SRS FR-ORD-01..05): a piece of sewing work for a client, its stage and its money.
-- Same ownership model as clients: every row has an owner and RLS shows an owner only their own rows.

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  client_id uuid not null,
  title text not null check (char_length(title) between 1 and 120),
  stage text not null default 'waiting_deposit'
    check (stage in ('waiting_deposit', 'measuring', 'sewing', 'fitting', 'ready', 'delivered')),
  -- Money is whole piastres (1 EGP = 100), never a float.
  price_piastres integer not null default 0 check (price_piastres between 0 and 1000000000),
  paid_piastres integer not null default 0 check (paid_piastres between 0 and 1000000000),
  due_date date,
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  -- The API sets updated_at on every update (there is no trigger).
  updated_at timestamptz not null default now(),
  constraint orders_paid_within_price check (paid_piastres <= price_piastres),
  -- An order can only point at a client of the same owner. A client with orders cannot be deleted:
  -- the orders hold money records, so they are never removed as a side effect.
  foreign key (client_id, owner_id) references public.clients (id, owner_id) on delete restrict
);
create index orders_owner_stage_idx on public.orders (owner_id, stage);
create index orders_client_id_idx on public.orders (client_id);

alter table public.orders enable row level security;
revoke all on public.orders from anon, authenticated;
grant select, insert, update, delete on public.orders to authenticated;

create policy orders_owner on public.orders
  for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

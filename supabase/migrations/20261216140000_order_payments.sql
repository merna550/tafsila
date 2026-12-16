-- Order payments ledger (issue #430, SRS FR-WS-08, FR-ORD-04, ADR-430): each payment a client makes is a row with its
-- amount, method, date and receiver. Tafsila records money, it never moves it (ADR-410 point 5).
-- A mistake is voided with a reason, never deleted; `orders.paid_piastres` is the sum of the live payments, kept by the
-- database in the same transaction.

create table public.order_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  owner_id uuid not null,
  amount_piastres integer not null check (amount_piastres between 1 and 1000000000),
  method text not null check (method in ('cash', 'instapay', 'wallet', 'bank', 'other')),
  paid_on date not null default ((now() at time zone 'Africa/Cairo')::date),
  received_by text not null check (char_length(received_by) between 1 and 120),
  note text check (char_length(note) <= 500),
  voided_at timestamptz,
  void_reason text check (char_length(void_reason) between 1 and 300),
  voided_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint order_payments_void_pair check ((voided_at is null) = (void_reason is null)),
  -- A payment can only belong to an order of the same owner; deleting the order removes its ledger with it.
  foreign key (order_id, owner_id) references public.orders (id, owner_id) on delete cascade
);
create index order_payments_order_idx on public.order_payments (order_id, created_at);
create index order_payments_owner_paid_on_idx on public.order_payments (owner_id, paid_on);

-- Opening balance: an order that already has a paid amount gets one payment row. Triggers do not exist yet, so the
-- orders keep the paid amount they have (it equals the sum of this one row).
insert into public.order_payments (order_id, owner_id, amount_piastres, method, paid_on, received_by, note, created_at)
select o.id, o.owner_id, o.paid_piastres, 'other', (o.created_at at time zone 'Africa/Cairo')::date,
  coalesce(left(p.name, 120), 'Workshop'), 'opening balance', o.created_at
from public.orders o
left join public.profiles p on p.id = o.owner_id
where o.paid_piastres > 0;

-- ------------------------------------------------------------ access
-- Read and insert with the `money` permission; nobody deletes a row and the only update is a void (below).
alter table public.order_payments enable row level security;
revoke all on public.order_payments from anon, authenticated;
grant select, insert on public.order_payments to authenticated;

create policy order_payments_select on public.order_payments for select to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('money'))::uuid[])));
create policy order_payments_insert on public.order_payments for insert to authenticated
  with check (
    owner_id = any (((select private.workshop_owner_ids('money'))::uuid[]))
    and voided_at is null and void_reason is null and voided_by is null
  );

-- ------------------------------------------------------------ paid = sum of live payments
/**
 * After a payment is added or voided: locks the order row (so parallel payments queue up), recomputes the sum of the
 * live payments, refuses a sum above the price and stores the sum on the order.
 */
create function private.sync_order_paid()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_price integer;
  v_paid bigint;
begin
  select price_piastres into v_price from public.orders where id = new.order_id for update;
  select coalesce(sum(amount_piastres), 0) into v_paid
  from public.order_payments where order_id = new.order_id and voided_at is null;
  if v_paid > v_price then
    raise exception 'ORDER_PAID_TOO_HIGH' using errcode = '23514', detail = 'The payments are more than the order price';
  end if;
  update public.orders set paid_piastres = v_paid, updated_at = now() where id = new.order_id;
  return null;
end;
$$;

-- No column list: the guard trigger sets voided_at itself, and a column list only looks at the statement's own SET list.
create trigger order_payments_sync_paid after insert or update on public.order_payments
  for each row execute function private.sync_order_paid();

/** Refuses a direct change of `orders.paid_piastres`: only the payments trigger (trigger depth 2) may write it. */
create function private.guard_order_paid()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if pg_trigger_depth() < 2
    and new.paid_piastres is distinct from (case when tg_op = 'INSERT' then 0 else old.paid_piastres end) then
    raise exception 'paid_piastres is the sum of the order payments; record a payment instead'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger orders_guard_paid before insert or update of paid_piastres on public.orders
  for each row execute function private.guard_order_paid();

-- ------------------------------------------------------------ void
-- The only update a user may make: fill the three void columns of a live payment. Everything else stays fixed by the
-- column grant, and this trigger stamps who and when and refuses un-voiding or voiding twice.
/** Stamps `voided_at` and `voided_by` on a void and refuses any other change of the void columns. */
create function private.guard_payment_void()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.voided_at is not null then
    raise exception 'ORDER_PAYMENT_VOIDED' using errcode = '42501';
  end if;
  if new.void_reason is null then
    raise exception 'A void needs a reason' using errcode = '23514';
  end if;
  new.voided_at := now();
  new.voided_by := auth.uid();
  return new;
end;
$$;

create trigger order_payments_guard_void before update of voided_at, void_reason, voided_by on public.order_payments
  for each row execute function private.guard_payment_void();

grant update (voided_at, void_reason, voided_by) on public.order_payments to authenticated;
create policy order_payments_void on public.order_payments for update to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('money'))::uuid[])))
  with check (owner_id = any (((select private.workshop_owner_ids('money'))::uuid[])));

-- ------------------------------------------------------------ history
/** Writes a `payment` event for a new payment and a `payment_void` event when one is voided. */
create function private.log_payment_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_events (order_id, owner_id, kind, actor_id, data)
    values (new.order_id, new.owner_id, 'payment', auth.uid(), jsonb_build_object(
      'paymentId', new.id, 'amountPiastres', new.amount_piastres, 'method', new.method));
  else
    insert into public.order_events (order_id, owner_id, kind, actor_id, data)
    values (new.order_id, new.owner_id, 'payment_void', auth.uid(), jsonb_build_object(
      'paymentId', new.id, 'amountPiastres', new.amount_piastres, 'reason', new.void_reason));
  end if;
  return null;
end;
$$;

create trigger order_payments_log_event after insert or update on public.order_payments
  for each row execute function private.log_payment_event();

-- Private functions stay closed to users and anon.
revoke all on function private.sync_order_paid() from public, anon, authenticated;
revoke all on function private.guard_order_paid() from public, anon, authenticated;
revoke all on function private.guard_payment_void() from public, anon, authenticated;
revoke all on function private.log_payment_event() from public, anon, authenticated;
grant execute on function private.sync_order_paid(), private.guard_order_paid(), private.guard_payment_void(),
  private.log_payment_event() to api_app, service_role;

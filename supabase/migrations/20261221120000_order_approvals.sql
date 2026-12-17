-- Client approval (issue #444, SRS FR-WS-20, ADR-444): before cutting, the client agrees to the spec from a link, without an
-- account. The token is 128 random bits and only its SHA-256 is stored. The table has no insert, update or delete grant for
-- anyone: every change goes through the private security definer functions below, which the API role calls. Expiry is judged
-- with the clock value the API passes in (never `now()`), so tests control time. `order_events` already accepts the
-- `approval_*` kinds (#427); the functions write them.

create table public.order_approvals (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  owner_id uuid not null,
  -- SHA-256 of the token, hex. The token itself is never stored.
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  -- The spec the client agrees to, frozen when the link is made (title, fabric, lining, price, deposit, due date, photo path).
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  status text not null default 'sent' check (status in ('sent', 'opened', 'noted', 'approved', 'superseded')),
  note text check (char_length(note) between 1 and 500),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  opened_at timestamptz,
  noted_at timestamptz,
  approved_at timestamptz,
  foreign key (order_id, owner_id) references public.orders (id, owner_id) on delete cascade
);
-- One live link per order: a new link supersedes the older one first.
create unique index order_approvals_one_live_idx on public.order_approvals (order_id) where status <> 'superseded';
create index order_approvals_owner_idx on public.order_approvals (owner_id);

-- ------------------------------------------------------------ access
-- Owners read their approvals (never the token hash); nobody writes through the table.
alter table public.order_approvals enable row level security;
revoke all on public.order_approvals from anon, authenticated;
grant select (id, order_id, owner_id, snapshot, status, note, expires_at, created_at, opened_at, noted_at, approved_at)
  on public.order_approvals to authenticated;
create policy order_approvals_select on public.order_approvals for select to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('orders'))::uuid[])));

-- ------------------------------------------------------------ make a link (workshop)
/**
 * Makes the approval link of an order: freezes its spec, supersedes the older link and writes an `approval_sent` event. The
 * API has already read the order as the caller (RLS), so p_order is one the caller may act on; this function re-reads it
 * and builds the snapshot itself, so the table and its shape have one writer. Returns no row when the order does not exist.
 * The link lives 30 days from p_now.
 */
create function private.create_order_approval(p_order uuid, p_hash text, p_now timestamptz, p_actor uuid)
returns table (id uuid, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders%rowtype;
  v_id uuid;
  v_expires timestamptz := p_now + interval '30 days';
begin
  select * into o from public.orders where public.orders.id = p_order for update;
  if not found then
    return;
  end if;
  update public.order_approvals a set status = 'superseded' where a.order_id = o.id and a.status <> 'superseded';
  insert into public.order_approvals (order_id, owner_id, token_hash, snapshot, expires_at, created_at)
  values (
    o.id, o.owner_id, p_hash,
    jsonb_build_object(
      'title', o.title,
      'garmentType', o.garment_type,
      'fabricNote', o.fabric_note,
      'liningNote', o.lining_note,
      'measurementsOn', (select (m.created_at at time zone 'Africa/Cairo')::date
        from public.measurement_sets m where m.id = o.measurement_set_id and m.owner_id = o.owner_id),
      'pricePiastres', o.price_piastres,
      'depositPiastres', o.paid_piastres,
      'dueDate', o.due_date,
      'photoPath', o.photo_paths[1]
    ),
    v_expires, p_now
  ) returning public.order_approvals.id into v_id;
  insert into public.order_events (order_id, owner_id, kind, actor_id, data, at)
  values (o.id, o.owner_id, 'approval_sent', p_actor, jsonb_build_object('approvalId', v_id), p_now);
  return query select v_id, v_expires;
end;
$$;

-- ------------------------------------------------------------ the client's steps (public)
/**
 * Reads the approval behind a token hash for the client's page and marks it opened the first time (with an `approval_opened`
 * event). A wrong, expired (judged at p_now) or superseded link returns no row; the API answers all three the same way.
 */
create function private.open_order_approval(p_hash text, p_now timestamptz)
returns table (order_id uuid, owner_id uuid, status text, snapshot jsonb, workshop_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.order_approvals%rowtype;
begin
  select * into a from public.order_approvals x
  where x.token_hash = p_hash and x.status <> 'superseded' and x.expires_at > p_now
  for update;
  if not found then
    return;
  end if;
  if a.status = 'sent' then
    update public.order_approvals set status = 'opened', opened_at = p_now where public.order_approvals.id = a.id;
    insert into public.order_events (order_id, owner_id, kind, data, at)
    values (a.order_id, a.owner_id, 'approval_opened', jsonb_build_object('approvalId', a.id), p_now);
    a.status := 'opened';
  end if;
  return query select a.order_id, a.owner_id, a.status, a.snapshot,
    coalesce(nullif((select w.display_name from public.workshop_profiles w where w.owner_id = a.owner_id), ''),
      (select p.name from public.profiles p where p.id = a.owner_id), '');
end;
$$;

/**
 * Approves: freezes the approval, writes `approval_approved` and moves an order in `waiting_deposit` to `measuring`. The row
 * is locked, so two approvals at once act once; an approved link answers `approved` again and changes nothing (idempotent).
 * Returns no row for a wrong, expired or superseded link.
 */
create function private.approve_order_approval(p_hash text, p_now timestamptz)
returns table (status text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.order_approvals%rowtype;
begin
  select * into a from public.order_approvals x
  where x.token_hash = p_hash and x.status <> 'superseded' and x.expires_at > p_now
  for update;
  if not found then
    return;
  end if;
  if a.status <> 'approved' then
    update public.order_approvals set status = 'approved', approved_at = p_now where public.order_approvals.id = a.id;
    insert into public.order_events (order_id, owner_id, kind, data, at)
    values (a.order_id, a.owner_id, 'approval_approved', jsonb_build_object('approvalId', a.id), p_now);
    update public.orders set stage = 'measuring'
    where public.orders.id = a.order_id and public.orders.owner_id = a.owner_id and public.orders.stage = 'waiting_deposit';
  end if;
  return query select 'approved'::text;
end;
$$;

/**
 * Stores the client's note (the last one wins) and writes `approval_note` (the event holds the approval id, never the text).
 * An approved link keeps its state and ignores the note. Returns no row for a wrong, expired or superseded link.
 */
create function private.add_order_approval_note(p_hash text, p_text text, p_now timestamptz)
returns table (status text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  a public.order_approvals%rowtype;
begin
  select * into a from public.order_approvals x
  where x.token_hash = p_hash and x.status <> 'superseded' and x.expires_at > p_now
  for update;
  if not found then
    return;
  end if;
  if a.status = 'approved' then
    return query select 'approved'::text;
    return;
  end if;
  update public.order_approvals set status = 'noted', note = p_text, noted_at = p_now where public.order_approvals.id = a.id;
  insert into public.order_events (order_id, owner_id, kind, data, at)
  values (a.order_id, a.owner_id, 'approval_note', jsonb_build_object('approvalId', a.id), p_now);
  return query select 'noted'::text;
end;
$$;

-- Private functions stay closed to users and anon (only the API's own role and the service role call them).
revoke all on function private.create_order_approval(uuid, text, timestamptz, uuid) from public, anon, authenticated;
revoke all on function private.open_order_approval(text, timestamptz) from public, anon, authenticated;
revoke all on function private.approve_order_approval(text, timestamptz) from public, anon, authenticated;
revoke all on function private.add_order_approval_note(text, text, timestamptz) from public, anon, authenticated;
grant execute on function private.create_order_approval(uuid, text, timestamptz, uuid),
  private.open_order_approval(text, timestamptz), private.approve_order_approval(text, timestamptz),
  private.add_order_approval_note(text, text, timestamptz)
  to api_app, service_role;

-- Change request after client approval (issue #452, SRS FR-WS-20, ADR-452): once the client approved, a change of price, due
-- date, fabric, lining or linked pattern version is one transaction that applies the change, logs the difference with a reason
-- and makes a new approval link (the approved one is superseded, never deleted). No new table.

alter table public.order_events drop constraint order_events_kind_check;
alter table public.order_events add constraint order_events_kind_check check (kind in (
  'created', 'stage', 'payment', 'payment_void', 'approval_sent', 'approval_opened',
  'approval_note', 'approval_approved', 'fitting', 'message', 'price', 'change_request'
));

-- A plain new link is refused while the live link is approved (see the comment inside).
/**
 * Makes the approval link of an order: freezes its spec, supersedes the older link and writes an `approval_sent` event. The
 * API has already read the order as the caller (RLS), so p_order is one the caller may act on; this function re-reads it
 * and builds the snapshot itself, so the table and its shape have one writer. Returns no row when the order does not exist.
 * The link lives 30 days from p_now. An order whose live link is approved takes no new plain link (issue #452): it raises, and a
 * change after approval goes through `private.create_order_change_request`, which supersedes the approved link first.
 */
create or replace function private.create_order_approval(p_order uuid, p_hash text, p_now timestamptz, p_actor uuid)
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
  if exists (select 1 from public.order_approvals a where a.order_id = o.id and a.status = 'approved') then
    raise exception 'order is already approved' using errcode = 'P0001';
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

/**
 * Applies a change request. p_changes holds only the fields to change (pricePiastres, dueDate, fabricNote, liningNote,
 * patternVersionId) and p_design the design of the new version (the API has checked both are the caller's). The order row is
 * locked; the live link must be `approved`, otherwise no row comes back and the API answers 409. One `change_request` event
 * records the reason and only the differences. The new link is made by `private.create_order_approval`, so the snapshot, the
 * hashing have one writer; the approved link is superseded just before it. The price must cover what was paid and the version
 * must be the owner's, in the design p_design (both re-checked here, under the lock). Returns the expiry of the new link.
 */
create function private.create_order_change_request(
  p_order uuid, p_hash text, p_now timestamptz, p_actor uuid, p_reason text, p_changes jsonb, p_design uuid
)
returns table (expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders%rowtype;
  v_old uuid;
  v_data jsonb;
  v_expires timestamptz;
begin
  select * into o from public.orders where public.orders.id = p_order for update;
  if not found then
    return;
  end if;
  select a.id into v_old from public.order_approvals a
  where a.order_id = o.id and a.status = 'approved';
  if v_old is null then
    return;
  end if;
  if (p_changes ? 'pricePiastres') and (p_changes->>'pricePiastres')::integer < o.paid_piastres then
    raise exception 'price is below what was paid' using errcode = '23514';
  end if;
  if p_changes ? 'patternVersionId' and not exists (
    select 1 from public.pattern_versions v
    where v.id = (p_changes->>'patternVersionId')::uuid and v.owner_id = o.owner_id and v.design_id = p_design
  ) then
    raise exception 'pattern version is not this order owner''s' using errcode = '23503';
  end if;
  v_data := jsonb_build_object('reason', p_reason, 'approvalId', v_old);
  if p_changes ? 'pricePiastres' then
    v_data := v_data || jsonb_build_object('price', jsonb_build_object('from', o.price_piastres, 'to', (p_changes->>'pricePiastres')::integer));
  end if;
  if p_changes ? 'dueDate' then
    v_data := v_data || jsonb_build_object('dueDate', jsonb_build_object('from', o.due_date, 'to', p_changes->>'dueDate'));
  end if;
  if p_changes ? 'fabricNote' then v_data := v_data || jsonb_build_object('fabric', true); end if;
  if p_changes ? 'liningNote' then v_data := v_data || jsonb_build_object('lining', true); end if;
  if p_changes ? 'patternVersionId' then v_data := v_data || jsonb_build_object('version', true); end if;
  update public.orders set
    price_piastres = coalesce((p_changes->>'pricePiastres')::integer, price_piastres),
    due_date = coalesce((p_changes->>'dueDate')::date, due_date),
    fabric_note = coalesce(p_changes->>'fabricNote', fabric_note),
    lining_note = coalesce(p_changes->>'liningNote', lining_note),
    pattern_version_id = coalesce((p_changes->>'patternVersionId')::uuid, pattern_version_id),
    design_id = case when p_changes ? 'patternVersionId' then p_design else design_id end
  where public.orders.id = o.id;
  insert into public.order_events (order_id, owner_id, kind, actor_id, data, at)
  values (o.id, o.owner_id, 'change_request', p_actor, v_data, p_now);
  update public.order_approvals set status = 'superseded' where public.order_approvals.id = v_old;
  select c.expires_at into v_expires from private.create_order_approval(o.id, p_hash, p_now, p_actor) c;
  return query select v_expires;
end;
$$;

revoke all on function private.create_order_change_request(uuid, text, timestamptz, uuid, text, jsonb, uuid)
  from public, anon, authenticated;
grant execute on function private.create_order_change_request(uuid, text, timestamptz, uuid, text, jsonb, uuid)
  to api_app, service_role;

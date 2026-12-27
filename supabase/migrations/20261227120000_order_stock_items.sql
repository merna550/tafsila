-- Pick fabric and lining from stock in the order form (issue #518, SRS FR-WS-05, ADR-518): an order keeps its fabric and
-- lining text, and a nullable link to the stock item the text was picked from. Same-owner composite foreign keys (the ADR-427
-- pattern): another workshop's item is refused by the database, and deleting an item only clears the link. Additive: no
-- backfill, an older order has no link. RLS and grants are unchanged (`orders` already grants its table to `authenticated`).

alter table public.orders
  add column fabric_item_id uuid,
  add column lining_item_id uuid,
  add constraint orders_fabric_item_fk foreign key (fabric_item_id, owner_id)
    references public.stock_items (id, owner_id) on delete set null (fabric_item_id),
  add constraint orders_lining_item_fk foreign key (lining_item_id, owner_id)
    references public.stock_items (id, owner_id) on delete set null (lining_item_id);

create index orders_fabric_item_idx on public.orders (fabric_item_id) where fabric_item_id is not null;
create index orders_lining_item_idx on public.orders (lining_item_id) where lining_item_id is not null;

/**
 * Applies a change request. p_changes holds only the fields to change (pricePiastres, dueDate, fabricNote, fabricItemId, liningNote,
 * liningItemId, patternVersionId) and p_design the design of the new version (the API has checked both are the caller's). The order row is
 * locked; the live link must be `approved`, otherwise no row comes back and the API answers 409. One `change_request` event
 * records the reason and only the differences. The new link is made by `private.create_order_approval`, so the snapshot, the
 * hashing have one writer; the approved link is superseded just before it. The price must cover what was paid and the version
 * must be the owner's, in the design p_design (both re-checked here, under the lock). Returns the expiry of the new link.
 */
create or replace function private.create_order_change_request(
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
    -- A new fabric text replaces the link too: an absent id clears the old link (issue #518).
    fabric_item_id = case when p_changes ? 'fabricNote' then (p_changes->>'fabricItemId')::uuid else fabric_item_id end,
    lining_note = coalesce(p_changes->>'liningNote', lining_note),
    lining_item_id = case when p_changes ? 'liningNote' then (p_changes->>'liningItemId')::uuid else lining_item_id end,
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

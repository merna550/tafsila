-- Accept an incoming request (issue #450, SRS FR-WS-19, ADR-450): one transaction finds the client by phone or creates
-- her, creates the order at "waiting for deposit" (with the deposit as its first payment) and marks the request accepted.
-- A second accept finds the request no longer new and is refused, so "exactly one client and one order" is enforced
-- here and not only by the API. The owner is a parameter the API fills from the verified token, never from a body.

create index incoming_requests_owner_new_idx on public.incoming_requests (owner_id, created_at desc)
  where status = 'new';

/**
 * Accepts the new, unexpired request p_request of workshop p_owner. Returns no row when the request is not that
 * owner's. Raises REQUEST_ALREADY_HANDLED when it is already accepted, declined or expired. The request row is locked
 * first, so two accepts at once queue up and the second one is refused.
 */
create function private.accept_incoming_request(
  p_owner uuid, p_request uuid, p_price integer, p_deposit integer, p_due date, p_notes text
)
returns table (new_order_id uuid, new_client_id uuid, client_created boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.incoming_requests;
  v_client uuid;
  v_created boolean := false;
  v_order uuid;
  v_receiver text;
begin
  select * into r from public.incoming_requests where id = p_request and owner_id = p_owner for update;
  if not found then
    return;
  end if;
  if r.status <> 'new' or r.expires_at <= now() then
    raise exception 'REQUEST_ALREADY_HANDLED' using errcode = 'P0001';
  end if;
  -- The triggers that record who acted read auth.uid(); inside this function it is the workshop owner.
  perform set_config('request.jwt.claims', json_build_object('sub', p_owner)::text, true);

  select c.id into v_client from public.clients c where c.owner_id = p_owner and c.phone = r.client_phone;
  if v_client is null then
    insert into public.clients (owner_id, name, phone) values (p_owner, r.client_name, r.client_phone)
      on conflict (owner_id, phone) where phone is not null do nothing
      returning id into v_client;
    v_created := v_client is not null;
    if v_client is null then
      select c.id into v_client from public.clients c where c.owner_id = p_owner and c.phone = r.client_phone;
    end if;
  end if;

  insert into public.orders (owner_id, client_id, title, price_piastres, due_date, notes, photo_paths)
  values (p_owner, v_client, r.piece, p_price, coalesce(p_due, r.needed_by), p_notes, '{}')
  returning id into v_order;

  if p_deposit > 0 then
    select coalesce(nullif(left(p.name, 120), ''), 'Workshop') into v_receiver from public.profiles p where p.id = p_owner;
    insert into public.order_payments (order_id, owner_id, amount_piastres, method, received_by, note)
    values (v_order, p_owner, p_deposit, 'cash', coalesce(v_receiver, 'Workshop'), 'deposit');
  end if;

  update public.incoming_requests set status = 'accepted', order_id = v_order where id = p_request;
  return query select v_order, v_client, v_created;
end;
$$;

revoke all on function private.accept_incoming_request(uuid, uuid, integer, integer, date, text) from public, anon, authenticated;
grant execute on function private.accept_incoming_request(uuid, uuid, integer, integer, date, text) to api_app, service_role;

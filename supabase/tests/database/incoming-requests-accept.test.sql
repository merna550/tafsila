-- pgTAP tests for issue #450: private.accept_incoming_request (one client, one order, never twice). Run: pnpm db:test
begin;
select plan(14);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@t.test', 'authenticated', 'authenticated');
update public.profiles set name = 'Owner A' where id = 'aaaaaaaa-0000-4000-8000-000000000001';

insert into public.incoming_requests (id, owner_id, client_name, client_phone, piece, note, needed_by, photo_paths) values
  ('11111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000001', 'Mona', '+201001234567', 'Abaya', 'n', '2027-02-01', '{}'),
  ('11111111-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'Mona again', '+201001234567', 'Skirt', null, null, '{}'),
  ('11111111-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-000000000001', 'Old', '+201001234568', 'Dress', null, null, '{}'),
  ('11111111-0000-4000-8000-000000000004', 'aaaaaaaa-0000-4000-8000-000000000001', 'Declined', '+201001234569', 'Dress', null, null, '{}');
update public.incoming_requests set status = 'declined' where id = '11111111-0000-4000-8000-000000000004';
update public.incoming_requests set expires_at = now() - interval '1 day' where id = '11111111-0000-4000-8000-000000000003';

create function pg_temp.act_as(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
create function pg_temp.reset() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
end $$;
grant execute on function pg_temp.act_as(uuid), pg_temp.reset() to public;

-- 1-5 accept creates one client, one order at waiting for deposit with the due date of the request, and the deposit
select is(
  (select count(*)::int from private.accept_incoming_request('aaaaaaaa-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000001', 150000, 50000, null, 'n')),
  1, '1 accept returns the new order');
select is(
  (select count(*)::int from public.clients where owner_id = 'aaaaaaaa-0000-4000-8000-000000000001' and phone = '+201001234567'),
  1, '2 accept creates the client');
select results_eq(
  $$ select stage, price_piastres, paid_piastres, due_date::text from public.orders where title = 'Abaya' $$,
  $$ values ('waiting_deposit', 150000, 50000, '2027-02-01') $$,
  '3 the order waits for the deposit, carries the price and takes the needed-by date');
select is(
  (select count(*)::int from public.order_payments where order_id = (select id from public.orders where title = 'Abaya') and note = 'deposit' and received_by = 'Owner A'),
  1, '4 the deposit is one payment received by the owner');
select results_eq(
  $$ select status, (order_id is not null)::text from public.incoming_requests where id = '11111111-0000-4000-8000-000000000001' $$,
  $$ values ('accepted', 'true') $$, '5 the request is accepted and linked to the order');

-- 6 a second accept is refused
select throws_ok(
  $$ select * from private.accept_incoming_request('aaaaaaaa-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000001', 1, 0, null, null) $$,
  'P0001', 'REQUEST_ALREADY_HANDLED', '6 accepting twice is refused');
select is((select count(*)::int from public.orders where title = 'Abaya'), 1, '7 and no second order exists');

-- 8-9 the same phone reuses the client
select is(
  (select client_created from private.accept_incoming_request('aaaaaaaa-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000002', 1000, 0, '2027-03-01', null)),
  false, '8 a known phone reuses the client');
select is(
  (select count(*)::int from public.clients where owner_id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  1, '9 still one client');

-- 10-11 declined and expired requests are refused
select throws_ok(
  $$ select * from private.accept_incoming_request('aaaaaaaa-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000004', 1, 0, null, null) $$,
  'P0001', 'REQUEST_ALREADY_HANDLED', '10 a declined request cannot be accepted');
select throws_ok(
  $$ select * from private.accept_incoming_request('aaaaaaaa-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000003', 1, 0, null, null) $$,
  'P0001', 'REQUEST_ALREADY_HANDLED', '11 an expired request cannot be accepted');

-- 12 another owner finds nothing
select is(
  (select count(*)::int from private.accept_incoming_request('bbbbbbbb-0000-4000-8000-000000000002', '11111111-0000-4000-8000-000000000003', 1, 0, null, null)),
  0, '12 another owner cannot accept the request');

-- 13 users cannot call the function; accepted rows survive the expiry job
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select throws_ok(
  $$ select * from private.accept_incoming_request('aaaaaaaa-0000-4000-8000-000000000001', '11111111-0000-4000-8000-000000000004', 1, 0, null, null) $$,
  '42501', null, '13 an authenticated user cannot execute the accept function');
select pg_temp.reset();
update public.incoming_requests set expires_at = now() - interval '1 day' where id = '11111111-0000-4000-8000-000000000001';
select is(
  (select count(*)::int from private.expired_incoming_requests(now(), 100) where id = '11111111-0000-4000-8000-000000000001'),
  0, '14 an accepted request is never listed as expired');

select * from finish();
rollback;

-- pgTAP tests for issue #430: the order payments ledger, the paid total, voids and access. Run: pnpm db:test
begin;
select plan(18);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@t.test', 'authenticated', 'authenticated');
insert into public.clients (id, owner_id, name) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A client'),
  ('bbbbbbbb-0000-4000-8000-0000000000b1', 'bbbbbbbb-0000-4000-8000-000000000002', 'B client');
-- Set up as superuser: the opening-balance rule is a migration step, here a plain order has no payments.
insert into public.orders (id, owner_id, client_id, title, price_piastres) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'A order', 1000),
  ('bbbbbbbb-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-0000000000b1', 'B order', 1000);
insert into public.order_payments (id, order_id, owner_id, amount_piastres, method, received_by) values
  ('bbbbbbbb-0000-4000-8000-0000000000e9', 'bbbbbbbb-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000002', 100, 'cash', 'B');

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

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');

-- 1-3 paid follows the live payments
insert into public.order_payments (id, order_id, owner_id, amount_piastres, method, received_by) values
  ('aaaaaaaa-0000-4000-8000-0000000000e1', 'aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 600, 'cash', 'A'),
  ('aaaaaaaa-0000-4000-8000-0000000000e2', 'aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 300, 'instapay', 'A');
select is((select paid_piastres from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'), 900, '1 paid is the sum of the payments');
update public.order_payments set void_reason = 'typo' where id = 'aaaaaaaa-0000-4000-8000-0000000000e1';
select is((select paid_piastres from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'), 300, '2 a void drops the paid amount');
select ok((select voided_at is not null and voided_by = 'aaaaaaaa-0000-4000-8000-000000000001' from public.order_payments where id = 'aaaaaaaa-0000-4000-8000-0000000000e1'), '3 the void is stamped with time and caller');

-- 4-5 over the price is refused, up to the price is fine
select throws_ok(
  $$insert into public.order_payments (order_id, owner_id, amount_piastres, method, received_by) values ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 701, 'cash', 'A')$$,
  '23514', 'ORDER_PAID_TOO_HIGH', '4 a payment over the remaining amount is refused');
select lives_ok(
  $$insert into public.order_payments (order_id, owner_id, amount_piastres, method, received_by) values ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 700, 'wallet', 'A')$$,
  '5 a payment that fills the price is accepted');

-- 6 the second of two payments that together pass the price is the one refused (the trigger locks the order row)
select throws_ok(
  $$insert into public.order_payments (order_id, owner_id, amount_piastres, method, received_by) values ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 1, 'cash', 'A')$$,
  '23514', 'ORDER_PAID_TOO_HIGH', '6 a further payment on a fully paid order is refused');
select is((select paid_piastres from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'), 1000, '7 the refused payment left paid unchanged');

-- 8-9 amounts and methods are checked
select throws_ok(
  $$insert into public.order_payments (order_id, owner_id, amount_piastres, method, received_by) values ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 0, 'cash', 'A')$$,
  '23514', null, '8 a zero amount is refused');
select throws_ok(
  $$insert into public.order_payments (order_id, owner_id, amount_piastres, method, received_by) values ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 1, 'card', 'A')$$,
  '23514', null, '9 an unknown method is refused');

-- 10-12 nobody changes an amount, deletes a payment, or sets paid by hand
select throws_ok(
  $$update public.order_payments set amount_piastres = 1 where id = 'aaaaaaaa-0000-4000-8000-0000000000e2'$$,
  '42501', null, '10 a user cannot change an amount');
select throws_ok(
  $$delete from public.order_payments where id = 'aaaaaaaa-0000-4000-8000-0000000000e2'$$,
  '42501', null, '11 a user cannot delete a payment');
select throws_ok(
  $$update public.orders set paid_piastres = 5 where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'$$,
  '42501', null, '12 a user cannot set the paid amount of an order');

-- 13 a payment already voided cannot be voided again
select throws_ok(
  $$update public.order_payments set void_reason = 'again' where id = 'aaaaaaaa-0000-4000-8000-0000000000e1'$$,
  '42501', 'ORDER_PAYMENT_VOIDED', '13 a voided payment cannot be voided twice');

-- 14-16 other workshop: invisible and untouchable
select is((select count(*)::int from public.order_payments where order_id = 'bbbbbbbb-0000-4000-8000-0000000000c2'), 0, '14 another workshop''s payments are invisible');
select throws_ok(
  $$insert into public.order_payments (order_id, owner_id, amount_piastres, method, received_by) values ('bbbbbbbb-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000002', 1, 'cash', 'A')$$,
  '42501', null, '15 a payment cannot be added for another workshop');
update public.order_payments set void_reason = 'x' where id = 'bbbbbbbb-0000-4000-8000-0000000000e9';
select is((select voided_at from public.order_payments where id = 'bbbbbbbb-0000-4000-8000-0000000000e9'), null, '16 another workshop''s payment cannot be voided');

-- 17 history
select is(
  (select array_agg(kind order by at, kind) from public.order_events where order_id = 'aaaaaaaa-0000-4000-8000-0000000000c1' and kind like 'payment%'),
  array['payment', 'payment', 'payment', 'payment_void'],
  '17 payments and the void are written to the order history');

-- 18 a payment written by the table owner (setup, seed) moves paid too
select pg_temp.reset();
select is((select paid_piastres from public.orders where id = 'bbbbbbbb-0000-4000-8000-0000000000c2'), 100, '18 paid follows a payment inserted outside the API role too');

select * from finish();
rollback;

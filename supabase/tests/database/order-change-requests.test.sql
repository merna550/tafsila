-- pgTAP tests for issue #452: private.create_order_change_request (change after client approval). Run: pnpm db:test
begin;
select plan(19);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@t.test', 'authenticated', 'authenticated');
insert into public.clients (id, owner_id, name) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A client'),
  ('bbbbbbbb-0000-4000-8000-0000000000b1', 'bbbbbbbb-0000-4000-8000-000000000002', 'B client');
insert into public.orders (id, owner_id, client_id, title, stage, price_piastres, paid_piastres, due_date, fabric_note) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'A dress', 'waiting_deposit', 250000, 0, '2027-01-20', 'Black satin'),
  ('aaaaaaaa-0000-4000-8000-0000000000c4', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'A paid', 'measuring', 500000, 0, null, null),
  ('bbbbbbbb-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-0000000000b1', 'B order', 'waiting_deposit', 1000, 0, null, null);

insert into public.order_payments (order_id, owner_id, amount_piastres, method, received_by) values
  ('aaaaaaaa-0000-4000-8000-0000000000c4', 'aaaaaaaa-0000-4000-8000-000000000001', 100000, 'cash', 'A');

create function pg_temp.act_as(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
create function pg_temp.act_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
end $$;
create function pg_temp.reset() returns void language plpgsql as $$
begin
  reset role;
  perform set_config('request.jwt.claims', '', true);
end $$;
grant execute on function pg_temp.act_as(uuid), pg_temp.act_anon(), pg_temp.reset() to public;

select private.create_order_approval('aaaaaaaa-0000-4000-8000-0000000000c1', repeat('a', 64), '2027-01-01T10:00:00Z', 'aaaaaaaa-0000-4000-8000-000000000001');

-- 1 a link that is not approved yet takes no change request
select is((select count(*)::int from private.create_order_change_request('aaaaaaaa-0000-4000-8000-0000000000c1', repeat('b', 64), '2027-01-02T10:00:00Z', 'aaaaaaaa-0000-4000-8000-000000000001', 'too early', '{"pricePiastres": 300000}'::jsonb, null)), 0, '1 no row while the link is not approved');
select is((select price_piastres from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'), 250000, '2 and the order is unchanged');

-- 3-8 after approval the owner's change request applies, logs and replaces the link
select private.approve_order_approval(repeat('a', 64), '2027-01-01T12:00:00Z');
select is((select count(*)::int from private.create_order_change_request('aaaaaaaa-0000-4000-8000-0000000000c1', repeat('b', 64), '2027-01-02T10:00:00Z', 'aaaaaaaa-0000-4000-8000-000000000001', 'longer sleeve', '{"pricePiastres": 300000, "dueDate": "2027-02-10", "fabricNote": "White satin"}'::jsonb, null)), 1, '3 an approved order takes a change request and returns the new expiry');
select is((select price_piastres from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'), 300000, '4 the price changed');
select is((select due_date::text || fabric_note from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'), '2027-02-10White satin', '5 the due date and fabric changed');
select is((select count(*)::int from public.order_events where order_id = 'aaaaaaaa-0000-4000-8000-0000000000c1' and kind = 'change_request'), 1, '6 one change_request event is written');
select is((select data -> 'price' ->> 'from' || '>' || (data -> 'price' ->> 'to') || ' ' || (data ->> 'reason') from public.order_events where kind = 'change_request'), '250000>300000 longer sleeve', '7 the event holds the reason and the price difference');
select ok((select not (data ? 'fabricNote') and (data ->> 'fabric')::boolean from public.order_events where kind = 'change_request'), '8 the event keeps a fabric flag, not the text');

-- 9-11 the old link is superseded and dead; the new one is live
select is((select status from public.order_approvals where token_hash = repeat('a', 64)), 'superseded', '9 the approved link is superseded');
select is((select count(*)::int from private.open_order_approval(repeat('a', 64), '2027-01-03T10:00:00Z')), 0, '10 the old token no longer opens');
select is((select count(*)::int from private.open_order_approval(repeat('b', 64), '2027-01-03T10:00:00Z')), 1, '11 the new token opens');

-- 12 another owner's order has no approved link, so nothing happens to it
select is((select count(*)::int from private.create_order_change_request('bbbbbbbb-0000-4000-8000-0000000000c2', repeat('d', 64), '2027-01-02T10:00:00Z', 'aaaaaaaa-0000-4000-8000-000000000001', 'not hers', '{"pricePiastres": 5}'::jsonb, null)), 0, '12 an order without an approved link gets nothing');

-- 13-14 a plain new link is refused while the live link is approved (a change request is the only way)
select private.approve_order_approval(repeat('b', 64), '2027-01-03T12:00:00Z');
select throws_ok($$ select * from private.create_order_approval('aaaaaaaa-0000-4000-8000-0000000000c1', repeat('9', 64), '2027-01-04T10:00:00Z', null) $$, 'P0001', 'order is already approved', '13 no plain new link over an approved one');
select is((select status from public.order_approvals where token_hash = repeat('b', 64)), 'approved', '14 and the approved link stays');

-- 15-17 re-checked under the lock: a price below what was paid, and a version that is not the owner''s
select private.create_order_approval('aaaaaaaa-0000-4000-8000-0000000000c4', repeat('7', 64), '2027-01-05T10:00:00Z', null);
select private.approve_order_approval(repeat('7', 64), '2027-01-05T11:00:00Z');
select throws_ok($$ select * from private.create_order_change_request('aaaaaaaa-0000-4000-8000-0000000000c4', repeat('6', 64), '2027-01-06T10:00:00Z', null, 'x', '{"pricePiastres": 50000}'::jsonb, null) $$, '23514', 'price is below what was paid', '15 a price below the paid amount raises');
select throws_ok($$ select * from private.create_order_change_request('aaaaaaaa-0000-4000-8000-0000000000c4', repeat('6', 64), '2027-01-06T10:00:00Z', null, 'x', '{"patternVersionId": "cccccccc-0000-4000-8000-0000000000e1"}'::jsonb, 'cccccccc-0000-4000-8000-0000000000d1') $$, '23503', null, '16 a version that is not the owner''s raises');
select is((select status from public.order_approvals where token_hash = repeat('7', 64)), 'approved', '17 and the approved link stays after both refusals');

-- 18-19 only the API's own role may run it
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select throws_ok($$ select * from private.create_order_change_request('aaaaaaaa-0000-4000-8000-0000000000c1', repeat('e', 64), now(), null, 'x', '{"pricePiastres": 1}'::jsonb, null) $$, '42501', null, '18 a signed-in user cannot call it');
select pg_temp.act_anon();
select throws_ok($$ select * from private.create_order_change_request('aaaaaaaa-0000-4000-8000-0000000000c1', repeat('e', 64), now(), null, 'x', '{"pricePiastres": 1}'::jsonb, null) $$, '42501', null, '19 anon cannot call it');

select * from finish();
rollback;

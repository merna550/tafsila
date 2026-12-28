-- pgTAP tests for issue #528: the change request function checks a fabric or lining item under the order lock. Run: pnpm db:test
begin;
select plan(5);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated');
insert into public.clients (id, owner_id, name) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A client');
insert into public.stock_items (id, owner_id, kind, name, unit, archived_at) values
  ('aaaaaaaa-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-000000000001', 'fabric', 'Satin', 'cm', null),
  ('aaaaaaaa-0000-4000-8000-0000000000d2', 'aaaaaaaa-0000-4000-8000-000000000001', 'lining', 'Cotton', 'cm', null),
  ('aaaaaaaa-0000-4000-8000-0000000000d3', 'aaaaaaaa-0000-4000-8000-000000000001', 'fabric', 'Old', 'cm', now());
insert into public.orders (id, owner_id, client_id, title, stage, price_piastres) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'A dress', 'waiting_deposit', 1000);
select private.create_order_approval('aaaaaaaa-0000-4000-8000-0000000000c1', repeat('a', 64), '2027-01-01T10:00:00Z', 'aaaaaaaa-0000-4000-8000-000000000001');
select private.approve_order_approval(repeat('a', 64), '2027-01-01T12:00:00Z');

-- 1-3 an archived item, a lining as the fabric and a fabric as the lining are refused
select throws_ok($$select * from private.create_order_change_request('aaaaaaaa-0000-4000-8000-0000000000c1', repeat('b', 64), '2027-01-02T10:00:00Z', null, 'x',
  '{"fabricNote": "Old", "fabricItemId": "aaaaaaaa-0000-4000-8000-0000000000d3"}'::jsonb, null)$$, '23503', null, '1 an archived fabric item is refused');
select throws_ok($$select * from private.create_order_change_request('aaaaaaaa-0000-4000-8000-0000000000c1', repeat('b', 64), '2027-01-02T10:00:00Z', null, 'x',
  '{"fabricNote": "Cotton", "fabricItemId": "aaaaaaaa-0000-4000-8000-0000000000d2"}'::jsonb, null)$$, '23503', null, '2 a lining item as the fabric is refused');
select throws_ok($$select * from private.create_order_change_request('aaaaaaaa-0000-4000-8000-0000000000c1', repeat('b', 64), '2027-01-02T10:00:00Z', null, 'x',
  '{"liningNote": "Satin", "liningItemId": "aaaaaaaa-0000-4000-8000-0000000000d1"}'::jsonb, null)$$, '23503', null, '3 a fabric item as the lining is refused');

-- 4-5 a good item still sets the link
select private.create_order_change_request('aaaaaaaa-0000-4000-8000-0000000000c1', repeat('c', 64), '2027-01-03T10:00:00Z', 'aaaaaaaa-0000-4000-8000-000000000001', 'ok',
  '{"fabricNote": "Satin", "fabricItemId": "aaaaaaaa-0000-4000-8000-0000000000d1", "liningNote": "Cotton", "liningItemId": "aaaaaaaa-0000-4000-8000-0000000000d2"}'::jsonb, null);
select is((select fabric_item_id from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'), 'aaaaaaaa-0000-4000-8000-0000000000d1'::uuid, '4 a usable fabric item is linked');
select is((select lining_item_id from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'), 'aaaaaaaa-0000-4000-8000-0000000000d2'::uuid, '5 a usable lining item is linked');

select * from finish();
rollback;

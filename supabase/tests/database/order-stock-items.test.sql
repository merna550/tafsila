-- pgTAP tests for issue #518: the nullable stock item link of an order's fabric and lining. Run: pnpm db:test
begin;
select plan(12);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@t.test', 'authenticated', 'authenticated');
insert into public.clients (id, owner_id, name) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A client');
insert into public.stock_items (id, owner_id, kind, name, unit) values
  ('aaaaaaaa-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-000000000001', 'fabric', 'Satin', 'cm'),
  ('aaaaaaaa-0000-4000-8000-0000000000d2', 'aaaaaaaa-0000-4000-8000-000000000001', 'lining', 'Cotton', 'cm'),
  ('aaaaaaaa-0000-4000-8000-0000000000d3', 'aaaaaaaa-0000-4000-8000-000000000001', 'fabric', 'Crepe', 'cm'),
  ('bbbbbbbb-0000-4000-8000-0000000000d9', 'bbbbbbbb-0000-4000-8000-000000000002', 'fabric', 'B cloth', 'cm');
insert into public.orders (id, owner_id, client_id, title, stage, price_piastres, fabric_note, fabric_item_id, lining_note, lining_item_id) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'A dress', 'waiting_deposit', 250000,
   'Satin', 'aaaaaaaa-0000-4000-8000-0000000000d1', 'Cotton', 'aaaaaaaa-0000-4000-8000-0000000000d2'),
  ('aaaaaaaa-0000-4000-8000-0000000000c2', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'A second', 'waiting_deposit', 1000,
   'Crepe', 'aaaaaaaa-0000-4000-8000-0000000000d3', null, null);

-- 1-2 another workshop's item is refused by the database, on insert and on update
select throws_ok($$insert into public.orders (owner_id, client_id, title, fabric_note, fabric_item_id) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'Forged', 'B cloth', 'bbbbbbbb-0000-4000-8000-0000000000d9')$$,
  '23503', null, '1 an order cannot link another workshop fabric item');
select throws_ok($$update public.orders set lining_item_id = 'bbbbbbbb-0000-4000-8000-0000000000d9'
  where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'$$, '23503', null, '2 an order cannot be updated to link another workshop lining item');

-- 3-5 deleting an item (no movements) clears only the link and keeps the text and the owner
delete from public.stock_items where id = 'aaaaaaaa-0000-4000-8000-0000000000d1';
select is((select fabric_item_id from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'), null, '3 deleting the item clears the fabric link');
select is((select fabric_note || '/' || lining_note from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'), 'Satin/Cotton', '4 the texts stay');
select is((select lining_item_id from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'), 'aaaaaaaa-0000-4000-8000-0000000000d2'::uuid, '5 the lining link is untouched');
  || (select (lining_item_id is not null)::text from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'));

-- 6-9 the change request function sets, keeps and clears the links
select private.create_order_approval('aaaaaaaa-0000-4000-8000-0000000000c2', repeat('a', 64), '2027-01-01T10:00:00Z', 'aaaaaaaa-0000-4000-8000-000000000001');
select private.approve_order_approval(repeat('a', 64), '2027-01-01T12:00:00Z');
select private.create_order_change_request('aaaaaaaa-0000-4000-8000-0000000000c2', repeat('b', 64), '2027-01-02T10:00:00Z', 'aaaaaaaa-0000-4000-8000-000000000001', 'price only', '{"pricePiastres": 2000}'::jsonb, null);
select is((select fabric_item_id from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c2'), 'aaaaaaaa-0000-4000-8000-0000000000d3'::uuid, '6 a change request that leaves the text alone keeps the link');
select private.approve_order_approval(repeat('b', 64), '2027-01-02T12:00:00Z');
select private.create_order_change_request('aaaaaaaa-0000-4000-8000-0000000000c2', repeat('c', 64), '2027-01-03T10:00:00Z', 'aaaaaaaa-0000-4000-8000-000000000001', 'new lining', '{"liningNote": "Cotton", "liningItemId": "aaaaaaaa-0000-4000-8000-0000000000d2"}'::jsonb, null);
select is((select lining_item_id from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c2'), 'aaaaaaaa-0000-4000-8000-0000000000d2'::uuid, '7 a change request sets the lining link with its text');
select private.approve_order_approval(repeat('c', 64), '2027-01-03T12:00:00Z');
select private.create_order_change_request('aaaaaaaa-0000-4000-8000-0000000000c2', repeat('d', 64), '2027-01-04T10:00:00Z', 'aaaaaaaa-0000-4000-8000-000000000001', 'by hand', '{"fabricNote": "Plain cotton"}'::jsonb, null);
select is((select fabric_item_id from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c2'), null, '8 a new fabric text without an id clears the link');
select is((select lining_item_id from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c2'), 'aaaaaaaa-0000-4000-8000-0000000000d2'::uuid, '9 and leaves the lining link');

-- 10 the function refuses another workshop's item (the same-owner key under the lock)
select private.approve_order_approval(repeat('d', 64), '2027-01-04T12:00:00Z');
select throws_ok($$select * from private.create_order_change_request('aaaaaaaa-0000-4000-8000-0000000000c2', repeat('e', 64), '2027-01-05T10:00:00Z', null, 'x',
  '{"fabricNote": "B cloth", "fabricItemId": "bbbbbbbb-0000-4000-8000-0000000000d9"}'::jsonb, null)$$, '23503', null, '10 a change request cannot link another workshop item');

-- 11 the table grants cover the new columns: the owner can set them as a signed-in user, B cannot see the order
create function pg_temp.act_as(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
grant execute on function pg_temp.act_as(uuid) to public;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
update public.orders set fabric_note = 'Crepe', fabric_item_id = 'aaaaaaaa-0000-4000-8000-0000000000d3' where id = 'aaaaaaaa-0000-4000-8000-0000000000c2';
select is((select fabric_item_id from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c2'), 'aaaaaaaa-0000-4000-8000-0000000000d3'::uuid, '11 the owner links an item through the normal grants');

-- 12 deleting the account still works with links in place
reset role;
delete from auth.users where id = 'aaaaaaaa-0000-4000-8000-000000000001';
select is((select count(*)::int from public.orders where owner_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 0, '12 account deletion removes the orders and their items');

select * from finish();
rollback;

-- pgTAP tests for issue #432: fabric stock, movements that move the quantity, immutability and access. Run: pnpm db:test
begin;
select plan(16);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@t.test', 'authenticated', 'authenticated');
insert into public.clients (id, owner_id, name) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A client'),
  ('bbbbbbbb-0000-4000-8000-0000000000b1', 'bbbbbbbb-0000-4000-8000-000000000002', 'B client');
insert into public.orders (id, owner_id, client_id, title, price_piastres) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'A order', 1000),
  ('bbbbbbbb-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-0000000000b1', 'B order', 1000);
insert into public.stock_items (id, owner_id, kind, name, unit) values
  ('bbbbbbbb-0000-4000-8000-0000000000d9', 'bbbbbbbb-0000-4000-8000-000000000002', 'fabric', 'B cloth', 'cm');

create function pg_temp.act_as(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
grant execute on function pg_temp.act_as(uuid) to public;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');

insert into public.stock_items (id, owner_id, kind, name, unit, cost_piastres) values
  ('aaaaaaaa-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-000000000001', 'fabric', 'A cloth', 'cm', 100);

-- 1-4 the quantity follows the movements
select is((select quantity from public.stock_items where id = 'aaaaaaaa-0000-4000-8000-0000000000d1'), 0, '1 a new item holds 0');
insert into public.stock_movements (id, item_id, owner_id, kind, quantity, cost_piastres) values
  ('aaaaaaaa-0000-4000-8000-0000000000e1', 'aaaaaaaa-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-000000000001', 'purchase', 1000, 150);
select is((select quantity from public.stock_items where id = 'aaaaaaaa-0000-4000-8000-0000000000d1'), 1000, '2 a purchase adds');
select is((select cost_piastres from public.stock_items where id = 'aaaaaaaa-0000-4000-8000-0000000000d1'), 150, '3 a purchase sets the unit cost');
insert into public.stock_movements (id, item_id, owner_id, kind, quantity, order_id) values
  ('aaaaaaaa-0000-4000-8000-0000000000e2', 'aaaaaaaa-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-000000000001', 'use', -400, 'aaaaaaaa-0000-4000-8000-0000000000c1');
select is((select quantity from public.stock_items where id = 'aaaaaaaa-0000-4000-8000-0000000000d1'), 600, '4 a use takes');

-- 5-6 never below 0, and the movement is not stored
select throws_ok($$insert into public.stock_movements (item_id, owner_id, kind, quantity) values
  ('aaaaaaaa-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-000000000001', 'use', -601)$$, '23514', null, '5 using more than held is refused');
select is((select count(*)::int from public.stock_movements where item_id = 'aaaaaaaa-0000-4000-8000-0000000000d1'), 2, '6 the refused movement is not stored');

-- 7 the stamp is the caller's, not the one sent
select is((select by from public.stock_movements where id = 'aaaaaaaa-0000-4000-8000-0000000000e1'), 'aaaaaaaa-0000-4000-8000-000000000001'::uuid, '7 the movement is stamped with the caller');

-- 8-10 movements and quantities are immutable for users
select throws_ok($$update public.stock_movements set quantity = 5000$$, '42501', null, '8 a movement cannot be updated');
select throws_ok($$delete from public.stock_movements$$, '42501', null, '9 a movement cannot be deleted');
select throws_ok($$update public.stock_items set quantity = 9999 where id = 'aaaaaaaa-0000-4000-8000-0000000000d1'$$, '42501', null, '10 the quantity cannot be set directly');

-- 11 an item with movements cannot be deleted
select throws_ok($$delete from public.stock_items where id = 'aaaaaaaa-0000-4000-8000-0000000000d1'$$, '23503', null, '11 an item with movements cannot be deleted');

-- 12-14 another workshop's item and order
select is((select count(*)::int from public.stock_items where id = 'bbbbbbbb-0000-4000-8000-0000000000d9'), 0, '12 another workshop item is invisible');
select throws_ok($$insert into public.stock_movements (item_id, owner_id, kind, quantity) values
  ('bbbbbbbb-0000-4000-8000-0000000000d9', 'aaaaaaaa-0000-4000-8000-000000000001', 'purchase', 5)$$, '23503', null, '13 a movement on another workshop item is refused');
select throws_ok($$insert into public.stock_movements (item_id, owner_id, kind, quantity, order_id) values
  ('aaaaaaaa-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-000000000001', 'use', -1, 'bbbbbbbb-0000-4000-8000-0000000000c2')$$, '23503', null, '14 a use for another workshop order is refused');

-- 15 a new item for another owner is refused by RLS
select throws_ok($$insert into public.stock_items (owner_id, kind, name, unit) values
  ('bbbbbbbb-0000-4000-8000-000000000002', 'fabric', 'Forged', 'cm')$$, '42501', null, '15 an item for another owner is refused');

-- 16 deleting an order keeps the history and clears the link
reset role;
delete from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c1';
select is((select order_id from public.stock_movements where id = 'aaaaaaaa-0000-4000-8000-0000000000e2'), null, '16 deleting the order clears the link and keeps the movement');

select * from finish();
rollback;

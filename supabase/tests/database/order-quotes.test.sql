-- pgTAP tests for issue #446: order quotes, price templates, the price event and access. Run: pnpm db:test
begin;
select plan(13);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@t.test', 'authenticated', 'authenticated');
insert into public.clients (id, owner_id, name) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A client'),
  ('bbbbbbbb-0000-4000-8000-0000000000b1', 'bbbbbbbb-0000-4000-8000-000000000002', 'B client');
insert into public.orders (id, owner_id, client_id, title, price_piastres) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'A order', 100000),
  ('bbbbbbbb-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-0000000000b1', 'B order', 100000),
  ('bbbbbbbb-0000-4000-8000-0000000000c3', 'bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-0000000000b1', 'B order 2', 100000);
insert into public.order_quotes (order_id, owner_id, lines, overhead_percent, cost_piastres, margin_percent, suggested_piastres, final_piastres) values
  ('bbbbbbbb-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000002', '[]', 0, 1000, 10, 1100, 1100);

create function pg_temp.act_as(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
grant execute on function pg_temp.act_as(uuid) to public;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');

-- 1-3 a quote is saved once per order and replaced on conflict
insert into public.order_quotes (order_id, owner_id, lines, overhead_percent, cost_piastres, margin_percent, suggested_piastres, final_piastres) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', '[]', 10, 435000, 80, 783000, 783000);
select is((select final_piastres from public.order_quotes where order_id = 'aaaaaaaa-0000-4000-8000-0000000000c1'), 783000, '1 the owner saves a quote');
select throws_ok($$insert into public.order_quotes (order_id, owner_id, lines, overhead_percent, cost_piastres, margin_percent, suggested_piastres, final_piastres) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', '[]', 0, 1, 0, 1, 1)$$, '23505', null, '2 a second quote for the order is refused');
update public.order_quotes set final_piastres = 785000 where order_id = 'aaaaaaaa-0000-4000-8000-0000000000c1';
select is((select final_piastres from public.order_quotes where order_id = 'aaaaaaaa-0000-4000-8000-0000000000c1'), 785000, '3 the owner updates the quote');

-- 4-6 limits
select throws_ok($$update public.order_quotes set margin_percent = 501$$, '23514', null, '4 a margin above 500 is refused');
select throws_ok($$update public.order_quotes set final_piastres = -1$$, '23514', null, '5 a negative price is refused');
select throws_ok($$update public.order_quotes set lines = '{}'::jsonb$$, '23514', null, '6 lines must be an array');

-- 7-8 another workshop
select is((select count(*)::int from public.order_quotes where order_id = 'bbbbbbbb-0000-4000-8000-0000000000c2'), 0, '7 another workshop quote is invisible');
select throws_ok($$insert into public.order_quotes (order_id, owner_id, lines, overhead_percent, cost_piastres, margin_percent, suggested_piastres, final_piastres) values
  ('bbbbbbbb-0000-4000-8000-0000000000c3', 'aaaaaaaa-0000-4000-8000-000000000001', '[]', 0, 1, 0, 1, 1)$$, '23503', null, '8 a quote on another workshop order is refused');

-- 9-11 templates: own, deletable, invisible to others
insert into public.price_templates (id, owner_id, name, garment_type, lines, margin_percent) values
  ('aaaaaaaa-0000-4000-8000-0000000000e1', 'aaaaaaaa-0000-4000-8000-000000000001', 'Abaya', 'Abaya', '[]', 60);
select is((select count(*)::int from public.price_templates), 1, '9 the owner reads her template');
select throws_ok($$insert into public.price_templates (owner_id, name, lines, margin_percent) values
  ('bbbbbbbb-0000-4000-8000-000000000002', 'Forged', '[]', 10)$$, '42501', null, '10 a template for another owner is refused');
delete from public.price_templates;
select is((select count(*)::int from public.price_templates), 0, '11 the owner deletes her template');

-- 12-13 a price change writes one price event with the old and the new price; a stage change does not
update public.orders set price_piastres = 785000 where id = 'aaaaaaaa-0000-4000-8000-0000000000c1';
select is((select data from public.order_events where order_id = 'aaaaaaaa-0000-4000-8000-0000000000c1' and kind = 'price'),
  '{"fromPiastres": 100000, "toPiastres": 785000}'::jsonb, '12 a price change writes a price event');
update public.orders set stage = 'sewing' where id = 'aaaaaaaa-0000-4000-8000-0000000000c1';
select is((select count(*)::int from public.order_events where order_id = 'aaaaaaaa-0000-4000-8000-0000000000c1' and kind = 'price'), 1, '13 a stage change writes no price event');

select * from finish();
rollback;

-- pgTAP tests for issue #445: fit_corrections access, limits, the photo path shape and measurement_sets.source. Run: pnpm db:test
begin;
select plan(16);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@t.test', 'authenticated', 'authenticated');
insert into public.clients (id, owner_id, name) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A client'),
  ('bbbbbbbb-0000-4000-8000-0000000000b1', 'bbbbbbbb-0000-4000-8000-000000000002', 'B client');
insert into public.orders (id, owner_id, client_id, title) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'A order'),
  ('bbbbbbbb-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-0000000000b1', 'B order');
insert into public.measurement_sets (id, owner_id, label, data) values
  ('aaaaaaaa-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A set', '{}');
insert into public.fit_corrections (order_id, owner_id, position, measurement_key, delta_mm) values
  ('bbbbbbbb-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000002', 1, 'waist', -20);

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

select lives_ok(
  $$ insert into public.fit_corrections (order_id, owner_id, position, measurement_key, delta_mm, note)
     values ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 1, 'waist', -20, 'tight at the side') $$,
  '1 A records a correction on own order');
select is((select count(*)::int from public.fit_corrections where order_id = 'aaaaaaaa-0000-4000-8000-0000000000c1'), 1, '2 A sees own corrections');
select is((select count(*)::int from public.fit_corrections where order_id = 'bbbbbbbb-0000-4000-8000-0000000000c2'), 0, '2b A sees none of B');
select throws_ok(
  $$ insert into public.fit_corrections (order_id, owner_id, position, measurement_key, delta_mm)
     values ('bbbbbbbb-0000-4000-8000-0000000000c2', 'aaaaaaaa-0000-4000-8000-000000000001', 1, 'bust', 5) $$,
  '23503', null, '3 a correction cannot point at another workshop order');
select throws_ok(
  $$ insert into public.fit_corrections (order_id, owner_id, position, measurement_key, delta_mm)
     values ('aaaaaaaa-0000-4000-8000-0000000000c1', 'bbbbbbbb-0000-4000-8000-000000000002', 2, 'bust', 5) $$,
  '42501', null, '4 A cannot write a row owned by B');
select throws_ok(
  $$ insert into public.fit_corrections (order_id, owner_id, position, measurement_key, delta_mm)
     values ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 2, 'waist', 10) $$,
  '23505', null, '5 one pending correction per measurement and order');
select throws_ok(
  $$ insert into public.fit_corrections (order_id, owner_id, position, measurement_key, delta_mm)
     values ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 2, 'bust', 201) $$,
  '23514', null, '6 a delta above 20 cm is refused');
select throws_ok(
  $$ insert into public.fit_corrections (order_id, owner_id, position, measurement_key, delta_mm)
     values ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 2, 'bust', 0) $$,
  '23514', null, '7 a zero delta is refused');
select throws_ok(
  $$ insert into public.fit_corrections (order_id, owner_id, position, measurement_key, delta_mm)
     values ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 2, 'tail', 5) $$,
  '23514', null, '8 a key outside the measurements contract is refused');

-- fitting photo paths: only the exact path of this order and slot
select lives_ok(
  $$ update public.orders set fit_front_path = 'aaaaaaaa-0000-4000-8000-000000000001/aaaaaaaa-0000-4000-8000-0000000000c1/fit/front.jpg'
     where id = 'aaaaaaaa-0000-4000-8000-0000000000c1' $$,
  '9 A stores the front fitting photo path of own order');
select throws_ok(
  $$ update public.orders set fit_front_path = 'bbbbbbbb-0000-4000-8000-000000000002/bbbbbbbb-0000-4000-8000-0000000000c2/fit/front.jpg'
     where id = 'aaaaaaaa-0000-4000-8000-0000000000c1' $$,
  '23514', null, '10 a path into another workshop folder is refused');
select throws_ok(
  $$ update public.orders set fit_back_path = 'aaaaaaaa-0000-4000-8000-000000000001/aaaaaaaa-0000-4000-8000-0000000000c1/fit/front.jpg'
     where id = 'aaaaaaaa-0000-4000-8000-0000000000c1' $$,
  '23514', null, '11 the back slot only takes a back path');

select is((select source from public.measurement_sets where id = 'aaaaaaaa-0000-4000-8000-0000000000d1'), 'manual', '12 a measurement set is manual unless said otherwise');
select throws_ok(
  $$ update public.measurement_sets set source = 'guess' where id = 'aaaaaaaa-0000-4000-8000-0000000000d1' $$,
  '23514', null, '12b only known sources are accepted');

select pg_temp.act_as('bbbbbbbb-0000-4000-8000-000000000002');
select is((select count(*)::int from public.fit_corrections where owner_id = 'aaaaaaaa-0000-4000-8000-000000000001'), 0, '13 B reads no correction of A');
select pg_temp.reset();
select is((select count(*)::int from public.fit_corrections where owner_id in ('aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002')), 2, '14 both rows exist for the service connection');

select * from finish();
rollback;

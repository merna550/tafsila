-- pgTAP tests for issue #424: private.workshop_owner_ids / workshop_can and the policies built on them. Run: pnpm db:test
begin;
select plan(30);

-- Fixtures (as the superuser): users A and B, one client, measurement set and order each.
insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@t.test', 'authenticated', 'authenticated');
insert into public.clients (id, owner_id, name) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A client'),
  ('bbbbbbbb-0000-4000-8000-0000000000b1', 'bbbbbbbb-0000-4000-8000-000000000002', 'B client');
insert into public.measurement_sets (id, client_id, owner_id, label, data) values
  ('aaaaaaaa-0000-4000-8000-0000000000a2', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A set', '{}'),
  ('bbbbbbbb-0000-4000-8000-0000000000b2', 'bbbbbbbb-0000-4000-8000-0000000000b1', 'bbbbbbbb-0000-4000-8000-000000000002', 'B set', '{}');
insert into public.orders (id, owner_id, client_id, title) values
  ('aaaaaaaa-0000-4000-8000-0000000000a3', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'A order'),
  ('bbbbbbbb-0000-4000-8000-0000000000b3', 'bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-0000000000b1', 'B order');

-- Acts as a signed-in user (same role and claim the API sets), as anon, or back as the superuser.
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

-- 1-4 the helper as owner A
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select is(
  (select count(*)::int from unnest(array['clients.read', 'clients.write', 'orders', 'patterns', 'money',
    'reports', 'stock', 'requests', 'profile', 'team']) as p
   where private.workshop_can('aaaaaaaa-0000-4000-8000-000000000001', p)),
  10, '1 owner has all ten permissions on her own workshop');
select is(private.workshop_can('bbbbbbbb-0000-4000-8000-000000000002', 'orders'), false, '2 owner has nothing on another workshop');
select is(private.workshop_can('aaaaaaaa-0000-4000-8000-000000000001', 'payments'), false, '3 unknown permission is false');
select is(private.workshop_can('aaaaaaaa-0000-4000-8000-000000000001', null), false, '4 null permission is false');
select is(private.workshop_owner_ids('nope'), '{}'::uuid[], '5 unknown permission gives no workshops');

-- 6 no caller
select set_config('request.jwt.claims', '', true);
select is(private.workshop_owner_ids('orders'), '{}'::uuid[], '6 no caller gives no workshops');

-- 7-9 anonymous cannot reach the helper or the tables
select pg_temp.reset();
select pg_temp.act_anon();
select throws_ok($$ select private.workshop_can(null, 'orders') $$, '42501', null, '7 anon cannot call the helper');
select throws_ok($$ select * from public.clients $$, '42501', null, '8 anon cannot read clients');
select throws_ok($$ select * from public.orders $$, '42501', null, '9 anon cannot read orders');

-- 10-15 owner A reads and writes her own rows
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select is((select count(*)::int from public.clients), 1, '10 A sees only her client');
select is((select count(*)::int from public.measurement_sets), 1, '11 A sees only her set');
select is((select count(*)::int from public.orders), 1, '12 A sees only her order');
select lives_ok($$ insert into public.clients (name) values ('A second') $$, '13 A creates a client');
select lives_ok($$ update public.orders set title = 'A order 2' where id = 'aaaaaaaa-0000-4000-8000-0000000000a3' $$, '14 A updates her order');
select lives_ok($$ delete from public.measurement_sets where id = 'aaaaaaaa-0000-4000-8000-0000000000a2' $$, '15 A deletes her set');

-- 16-22 user B cannot see or change A rows
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-000000000002');
select is((select count(*)::int from public.clients where name like 'A %'), 0, '16 B sees none of A clients');
select is((select count(*)::int from public.orders where title like 'A %'), 0, '17 B sees none of A orders');
select is((select count(*)::int from public.measurement_sets where label = 'A set'), 0, '18 B sees none of A sets');
update public.clients set name = 'hacked' where id = 'aaaaaaaa-0000-4000-8000-0000000000a1';
update public.orders set title = 'hacked' where id = 'aaaaaaaa-0000-4000-8000-0000000000a3';
delete from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000a3';
select throws_ok(
  $$ insert into public.orders (owner_id, client_id, title)
     values ('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'x') $$,
  '42501', null, '19 B cannot create an order owned by A');
select pg_temp.reset();
select is((select name from public.clients where id = 'aaaaaaaa-0000-4000-8000-0000000000a1'), 'A client', '20 B update of A client changed nothing');
select is((select title from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000a3'), 'A order 2', '21 B update and delete of A order changed nothing');
select is((select count(*)::int from public.clients where id in ('aaaaaaaa-0000-4000-8000-0000000000a1', 'bbbbbbbb-0000-4000-8000-0000000000b1')), 2, '22 no fixture client was removed');

-- 23-24 every policy on the three tables goes through the helper
select is(
  (select count(*)::int from pg_policies
   where schemaname = 'public' and tablename in ('clients', 'measurement_sets', 'orders')
     and coalesce(qual, '') || coalesce(with_check, '') not like '%workshop_owner_ids%'),
  0, '23 every policy on clients, measurement_sets, orders uses workshop_owner_ids');
select is(
  (select count(*)::int from pg_policies
   where schemaname = 'public' and tablename in ('clients', 'measurement_sets', 'orders')
     and coalesce(qual, '') || coalesce(with_check, '') like '%auth.uid()%'),
  0, '24 no policy on those tables calls auth.uid() directly');

-- 25-27 function shape
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and p.proname in ('workshop_owner_ids', 'workshop_can') and p.prosecdef),
  2, '25 both functions are security definer');
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and p.proname in ('workshop_owner_ids', 'workshop_can') and p.provolatile = 's'),
  2, '26 both functions are stable');
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and p.proname in ('workshop_owner_ids', 'workshop_can')
     and p.proconfig @> array['search_path=""']),
  2, '27 both functions pin an empty search_path');

-- 28-30 privilege guard: users reach no other private function
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and p.proname not in ('workshop_owner_ids', 'workshop_can')
     and has_function_privilege('authenticated', p.oid, 'execute')),
  0, '28 authenticated can execute no other private function');
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and has_function_privilege('anon', p.oid, 'execute')),
  0, '29 anon can execute no private function');
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and p.proname in ('workshop_owner_ids', 'workshop_can')
     and has_function_privilege('api_app', p.oid, 'execute')),
  2, '30 the API role can execute both helpers');

select * from finish();
rollback;

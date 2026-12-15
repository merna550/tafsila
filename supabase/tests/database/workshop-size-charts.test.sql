-- pgTAP tests for issue #428: workshop size charts (columns, checks and policies). Run: pnpm db:test
begin;
select plan(14);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@t.test', 'authenticated', 'authenticated');
insert into public.size_charts (id, name, sizes, size_order, base_size, owner_id) values
  ('11111111-0000-4000-8000-000000000001', 'system chart', '{}', '{S,M,L}', 'M', null),
  ('22222222-0000-4000-8000-000000000002', 'A chart', '{}', '{50,52}', '50', 'aaaaaaaa-0000-4000-8000-000000000001'),
  ('33333333-0000-4000-8000-000000000003', 'B chart', '{}', '{50,52}', '50', 'bbbbbbbb-0000-4000-8000-000000000002');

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

-- 1-2 A sees the system chart and her own, not B's
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select is((select count(*)::int from public.size_charts where name in ('system chart', 'A chart', 'B chart')), 2, '1 A sees the system chart and her own, not B''s (the seeded default is not counted)');
select is((select count(*)::int from public.size_charts where name = 'B chart'), 0, '2 A cannot see B''s chart');

-- 3-4 A writes her own chart, not B's
select lives_ok($$ insert into public.size_charts (name, sizes, size_order, base_size, owner_id)
  values ('mine', '{}', '{S,M}', 'S', 'aaaaaaaa-0000-4000-8000-000000000001') $$, '3 A creates her own chart');
select throws_ok($$ insert into public.size_charts (name, sizes, size_order, base_size, owner_id)
  values ('theirs', '{}', '{S,M}', 'S', 'bbbbbbbb-0000-4000-8000-000000000002') $$,
  '42501', null, '4 A cannot create a chart for B');

-- 5-7 A cannot change the system chart or B's
update public.size_charts set name = 'hacked' where id in ('11111111-0000-4000-8000-000000000001', '33333333-0000-4000-8000-000000000003');
delete from public.size_charts where id = '11111111-0000-4000-8000-000000000001';
select pg_temp.reset();
select is((select name from public.size_charts where id = '11111111-0000-4000-8000-000000000001'), 'system chart', '5 A cannot update or delete the system chart');
select is((select name from public.size_charts where id = '33333333-0000-4000-8000-000000000003'), 'B chart', '6 A cannot update B''s chart');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select lives_ok($$ delete from public.size_charts where id = '22222222-0000-4000-8000-000000000002' $$, '7 A deletes her own chart');

-- 8-11 checks
select throws_ok($$ insert into public.size_charts (name, sizes, size_order, base_size, owner_id, is_default)
  values ('d', '{}', '{S}', 'S', 'aaaaaaaa-0000-4000-8000-000000000001', true) $$,
  '23514', null, '8 a chart with an owner cannot be the default');
select throws_ok($$ insert into public.size_charts (name, sizes, size_order, base_size, owner_id)
  values ('x', '{}', '{S,M}', 'L', 'aaaaaaaa-0000-4000-8000-000000000001') $$,
  '23514', null, '9 base_size must be one of size_order');
select throws_ok($$ insert into public.size_charts (name, sizes, size_order, base_size, owner_id)
  values ('x', '{}', (select array_agg(i::text) from generate_series(1, 31) i), '1', 'aaaaaaaa-0000-4000-8000-000000000001') $$,
  '23514', null, '10 31 sizes are refused');
select throws_ok($$ insert into public.size_charts (name, sizes, size_order, base_size, owner_id)
  values ('', '{}', '{S}', 'S', 'aaaaaaaa-0000-4000-8000-000000000001') $$,
  '23514', null, '11 an empty name is refused');

-- 12-13 anonymous reads only the system chart and cannot write
select pg_temp.reset();
select pg_temp.act_anon();
select is((select count(*)::int from public.size_charts where name in ('system chart', 'A chart', 'B chart')), 1, '12 anon sees only the system chart');
select throws_ok($$ insert into public.size_charts (name, sizes, size_order, base_size) values ('x', '{}', '{S}', 'S') $$,
  '42501', null, '13 anon cannot write');

-- 14 an admin still writes the system chart
select pg_temp.reset();
update public.profiles set role = 'admin' where id = 'bbbbbbbb-0000-4000-8000-000000000002';
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-000000000002');
select lives_ok($$ insert into public.size_charts (name, sizes, size_order, base_size) values ('admin chart', '{}', '{S}', 'S') $$,
  '14 an admin still creates a system chart');

select * from finish();
rollback;

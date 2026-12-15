-- pgTAP tests for issue #425: clients.phone, area and tags. Run: pnpm db:test
begin;
select plan(8);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@t.test', 'authenticated', 'authenticated');
insert into public.clients (id, owner_id, name, phone) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A client', '+201000000011');

create function pg_temp.act_as(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
grant execute on function pg_temp.act_as(uuid) to public;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');

select throws_ok(
  $$insert into public.clients (owner_id, name, phone) values ('aaaaaaaa-0000-4000-8000-000000000001', 'x', '0101')$$,
  '23514', null, 'a phone that is not E.164 is refused');
select throws_ok(
  $$insert into public.clients (owner_id, name, tags) values ('aaaaaaaa-0000-4000-8000-000000000001', 'x', array['a','b','c','d','e','f'])$$,
  '23514', null, 'six tags are refused');
select throws_ok(
  $$insert into public.clients (owner_id, name, tags) values ('aaaaaaaa-0000-4000-8000-000000000001', 'x', array['a',''])$$,
  '23514', null, 'an empty tag is refused');
select throws_ok(
  $$insert into public.clients (owner_id, name, area) values ('aaaaaaaa-0000-4000-8000-000000000001', 'x', '')$$,
  '23514', null, 'an empty area is refused');
select throws_ok(
  $$insert into public.clients (owner_id, name, phone) values ('aaaaaaaa-0000-4000-8000-000000000001', 'dup', '+201000000011')$$,
  '23505', null, 'the same phone twice for one workshop is refused');
select lives_ok(
  $$insert into public.clients (owner_id, name, phone, area, tags) values ('aaaaaaaa-0000-4000-8000-000000000001', 'ok', '+442079460958', 'Cairo', array['VIP'])$$,
  'a valid international phone with area and tags is accepted');

select pg_temp.act_as('bbbbbbbb-0000-4000-8000-000000000002');
select lives_ok(
  $$insert into public.clients (owner_id, name, phone) values ('bbbbbbbb-0000-4000-8000-000000000002', 'B', '+201000000011')$$,
  'the same phone is allowed in another workshop');
select is((select count(*)::int from public.clients where phone = '+442079460958'), 0, 'B cannot read A''s phone');

select * from finish();
rollback;

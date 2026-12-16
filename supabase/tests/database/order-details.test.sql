-- pgTAP tests for issue #427: order numbers, links and the append-only order_events. Run: pnpm db:test
begin;
select plan(20);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@t.test', 'authenticated', 'authenticated');
insert into public.clients (id, owner_id, name) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A client'),
  ('bbbbbbbb-0000-4000-8000-0000000000b1', 'bbbbbbbb-0000-4000-8000-000000000002', 'B client');
insert into public.measurement_sets (id, owner_id, client_id, label, data) values
  ('bbbbbbbb-0000-4000-8000-0000000000e1', 'bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-0000000000b1', 'B set', '{}'),
  ('aaaaaaaa-0000-4000-8000-0000000000e2', 'aaaaaaaa-0000-4000-8000-000000000001', null, 'A set', '{}');
insert into public.designs (id, owner_id, category, title) values
  ('aaaaaaaa-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-000000000001', 'dress', 'A design');

create function pg_temp.act_as(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
grant execute on function pg_temp.act_as(uuid) to public;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');

insert into public.orders (id, owner_id, client_id, title) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'one'),
  ('aaaaaaaa-0000-4000-8000-0000000000c2', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'two');

select is((select array_agg(number order by number) from public.orders), array[1001, 1002], '1 numbers start at 1001 per owner');

delete from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c2';
insert into public.orders (id, owner_id, client_id, title, number) values
  ('aaaaaaaa-0000-4000-8000-0000000000c3', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'three', 5);
select is((select number from public.orders where title = 'three'), 1003, '2 a deleted number is not reused and a sent number is ignored');

update public.orders set number = 1, title = 'one!' where id = 'aaaaaaaa-0000-4000-8000-0000000000c1';
select is((select number from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'), 1001, '3 an update cannot change the number');

select throws_ok(
  $$update public.orders set next_appointment_at = now() where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'$$,
  '23514', null, '4 an appointment time without a kind is refused');
select lives_ok(
  $$update public.orders set next_appointment_at = now(), next_appointment_kind = 'fitting' where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'$$,
  '5 an appointment with its kind is accepted');
select throws_ok(
  $$update public.orders set next_appointment_kind = 'party' where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'$$,
  '23514', null, '6 an unknown appointment kind is refused');

select throws_ok(
  $$update public.orders set measurement_set_id = 'bbbbbbbb-0000-4000-8000-0000000000e1' where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'$$,
  '23503', null, '7 an order cannot link another workshop''s measurement set');

-- 8-10 stage history written by the trigger
select is((select count(*)::int from public.order_events where order_id = 'aaaaaaaa-0000-4000-8000-0000000000c1'), 1, '8 a new order has one created event');
update public.orders set stage = 'sewing' where id = 'aaaaaaaa-0000-4000-8000-0000000000c1';
update public.orders set stage = 'sewing', title = 'again' where id = 'aaaaaaaa-0000-4000-8000-0000000000c1';
select is(
  (select count(*)::int from public.order_events
   where order_id = 'aaaaaaaa-0000-4000-8000-0000000000c1' and kind = 'stage'
     and from_stage = 'waiting_deposit' and to_stage = 'sewing'
     and actor_id = 'aaaaaaaa-0000-4000-8000-000000000001'),
  1, '9 a stage change writes exactly one event with the actor, and the same stage again writes none');
select is(
  (select count(*)::int from public.order_events where order_id = 'aaaaaaaa-0000-4000-8000-0000000000c1'), 2,
  '10 the order has two events in total');

-- 11-13 users cannot write the history
select throws_ok(
  $$insert into public.order_events (order_id, owner_id, kind) values ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 'payment')$$,
  '42501', null, '11 a user cannot insert an event');
select throws_ok(
  $$update public.order_events set kind = 'message'$$, '42501', null, '12 a user cannot update an event');
select throws_ok(
  $$delete from public.order_events$$, '42501', null, '13 a user cannot delete an event');

-- 14 deleting the design clears the link, not the order or its owner
update public.orders set design_id = 'aaaaaaaa-0000-4000-8000-0000000000d1' where id = 'aaaaaaaa-0000-4000-8000-0000000000c1';
delete from public.designs where id = 'aaaaaaaa-0000-4000-8000-0000000000d1';
select is(
  (select design_id is null and owner_id = 'aaaaaaaa-0000-4000-8000-000000000001' from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'),
  true, '14 deleting the design clears only the link');

-- 15 deleting the order removes its events
delete from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c1';
select is((select count(*)::int from public.order_events where order_id = 'aaaaaaaa-0000-4000-8000-0000000000c1'), 0, '15 deleting an order removes its events');

-- 16-17 another workshop
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-000000000002');
select is((select count(*)::int from public.order_events), 0, '16 B sees none of A''s events');
insert into public.orders (owner_id, client_id, title) values
  ('bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-0000000000b1', 'b one');
select is((select number from public.orders), 1001, '17 B''s first order is 1001 too');

-- 18-20 anon and private functions
select set_config('request.jwt.claims', '', true);
reset role;
select is(
  (select count(*)::int from information_schema.role_table_grants
   where grantee = 'anon' and table_schema = 'public' and table_name in ('orders', 'order_events')),
  0, '18 anon has no access to orders or order_events');
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'private' and p.proname in ('assign_order_number', 'keep_order_number', 'log_order_event')
     and has_function_privilege('authenticated', p.oid, 'execute')),
  0, '19 authenticated cannot execute the three order trigger functions');
select is(
  (select count(*)::int from information_schema.role_table_grants
   where grantee = 'authenticated' and table_schema = 'private' and table_name = 'order_counters'),
  0, '20 users have no access to the order counters');

select * from finish();
rollback;

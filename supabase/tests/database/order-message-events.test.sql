-- pgTAP tests for issue #434: a user may insert only a `message` event with a template name; nothing else. Run: pnpm db:test
begin;
select plan(7);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@t.test', 'authenticated', 'authenticated');
insert into public.clients (id, owner_id, name) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A client'),
  ('bbbbbbbb-0000-4000-8000-0000000000b1', 'bbbbbbbb-0000-4000-8000-000000000002', 'B client');
insert into public.orders (id, owner_id, client_id, title, price_piastres) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'A order', 1000),
  ('bbbbbbbb-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-0000000000b1', 'B order', 1000);

create function pg_temp.act_as(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
grant execute on function pg_temp.act_as(uuid) to public;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');

select lives_ok($$insert into public.order_events (order_id, owner_id, kind, actor_id, data) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 'message', 'aaaaaaaa-0000-4000-8000-000000000001', '{"template":"stageUpdate"}')$$,
  '1 a user records a message event for an own order');
select throws_ok($$insert into public.order_events (order_id, owner_id, kind, actor_id, data) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 'message', 'aaaaaaaa-0000-4000-8000-000000000001', '{"template":"stageUpdate","text":"hello"}')$$,
  '42501', null, '2 the message text cannot be stored');
select throws_ok($$insert into public.order_events (order_id, owner_id, kind, actor_id, data) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 'message', 'aaaaaaaa-0000-4000-8000-000000000001', '{"template":"other"}')$$,
  '42501', null, '3 an unknown template is refused');
select throws_ok($$insert into public.order_events (order_id, owner_id, kind, actor_id, data) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 'payment', 'aaaaaaaa-0000-4000-8000-000000000001', '{"template":"stageUpdate"}')$$,
  '42501', null, '4 another kind is refused');
select throws_ok($$insert into public.order_events (order_id, owner_id, kind, actor_id, data) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 'message', 'bbbbbbbb-0000-4000-8000-000000000002', '{"template":"stageUpdate"}')$$,
  '42501', null, '5 the actor must be the caller');
select throws_ok($$insert into public.order_events (order_id, owner_id, kind, actor_id, data) values
  ('bbbbbbbb-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000002', 'message', 'aaaaaaaa-0000-4000-8000-000000000001', '{"template":"stageUpdate"}')$$,
  '42501', null, '6 a message for another workshop is refused');
select throws_ok($$update public.order_events set data = '{}'$$, '42501', null, '7 an event still cannot be updated');

select * from finish();
rollback;

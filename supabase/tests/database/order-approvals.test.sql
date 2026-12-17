-- pgTAP tests for issue #444: order_approvals, the private functions, expiry judged with the passed clock, supersede, idempotent approve. Run: pnpm db:test
begin;
select plan(31);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@t.test', 'authenticated', 'authenticated');
insert into public.workshop_profiles (owner_id, slug, display_name) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'shop-a', 'Shop A');
insert into public.clients (id, owner_id, name) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A client'),
  ('bbbbbbbb-0000-4000-8000-0000000000b1', 'bbbbbbbb-0000-4000-8000-000000000002', 'B client');
insert into public.orders (id, owner_id, client_id, title, stage, price_piastres, paid_piastres, due_date, fabric_note, photo_paths) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'A dress', 'waiting_deposit', 250000, 0, '2027-01-20', 'Black satin',
   array['aaaaaaaa-0000-4000-8000-000000000001/aaaaaaaa-0000-4000-8000-0000000000c1/1.jpg']),
  ('aaaaaaaa-0000-4000-8000-0000000000c3', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'A suit', 'sewing', 1000, 0, null, null, '{}'),
  ('bbbbbbbb-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-0000000000b1', 'B order', 'waiting_deposit', 1000, 0, null, null, '{}');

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

-- 1-5 making a link freezes the spec and expires after 30 days from the passed clock
select is((select count(*)::int from private.create_order_approval('aaaaaaaa-0000-4000-8000-0000000000c1', repeat('a', 64), '2027-01-01T10:00:00Z', 'aaaaaaaa-0000-4000-8000-000000000001')), 1, '1 a link is made for an order');
select is((select snapshot ->> 'title' from public.order_approvals where token_hash = repeat('a', 64)), 'A dress', '2 the snapshot holds the title');
select is((select (snapshot ->> 'pricePiastres')::int * 1000 + (snapshot ->> 'depositPiastres')::int from public.order_approvals where token_hash = repeat('a', 64)), 250000000, '3 the snapshot holds the price and the deposit');
select is((select expires_at from public.order_approvals where token_hash = repeat('a', 64)), '2027-01-31T10:00:00Z'::timestamptz, '4 the link lives 30 days from the passed clock');
select is((select count(*)::int from public.order_events where order_id = 'aaaaaaaa-0000-4000-8000-0000000000c1' and kind = 'approval_sent'), 1, '5 an approval_sent event is written');

-- 6 an unknown order gives no row
select is((select count(*)::int from private.create_order_approval(gen_random_uuid(), repeat('e', 64), '2027-01-01T10:00:00Z', null)), 0, '6 an unknown order makes no link');

-- 7-8 a second link supersedes the first
select private.create_order_approval('aaaaaaaa-0000-4000-8000-0000000000c1', repeat('b', 64), '2027-01-02T10:00:00Z', 'aaaaaaaa-0000-4000-8000-000000000001');
select is((select status from public.order_approvals where token_hash = repeat('a', 64)), 'superseded', '7 the older link is superseded');
select throws_ok($$ insert into public.order_approvals (order_id, owner_id, token_hash, snapshot, expires_at) values ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', repeat('c', 64), '{}', now()) $$, '23505', null, '8 only one live link per order');

-- 9-12 opening: superseded, wrong and expired links give nothing; the live one opens once
select is((select count(*)::int from private.open_order_approval(repeat('a', 64), '2027-01-03T10:00:00Z')), 0, '9 a superseded link opens nothing');
select is((select count(*)::int from private.open_order_approval(repeat('9', 64), '2027-01-03T10:00:00Z')), 0, '10 a wrong token opens nothing');
select is((select count(*)::int from private.open_order_approval(repeat('b', 64), '2027-02-05T10:00:00Z')), 0, '11 an expired link opens nothing (judged with the passed clock)');
select is((select workshop_name || '/' || status from private.open_order_approval(repeat('b', 64), '2027-01-03T10:00:00Z')), 'Shop A/opened', '12 the live link opens and shows the workshop name');
select private.open_order_approval(repeat('b', 64), '2027-01-03T11:00:00Z');
select is((select count(*)::int from public.order_events where kind = 'approval_opened'), 1, '13 opening twice writes one approval_opened event');

-- 14-15 a note
select is((select status from private.add_order_approval_note(repeat('b', 64), 'Shorter please', '2027-01-03T12:00:00Z')), 'noted', '14 a note moves the link to noted');
select is((select note from public.order_approvals where token_hash = repeat('b', 64)), 'Shorter please', '15 the note is stored');
select is((select count(*)::int from public.order_events where kind = 'approval_note' and data = jsonb_build_object('approvalId', (select id from public.order_approvals where token_hash = repeat('b', 64)))), 1, '16 the event holds the approval id and not the text');
select is((select count(*)::int from private.add_order_approval_note(repeat('9', 64), 'x', '2027-01-03T12:00:00Z')), 0, '17 a note on a wrong token is refused');

-- 18-21 approve: stage moves once, idempotent, a later note is ignored
select is((select status from private.approve_order_approval(repeat('b', 64), '2027-01-04T10:00:00Z')), 'approved', '18 approve answers approved');
select is((select stage from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c1'), 'measuring', '19 the order moved from waiting_deposit to measuring');
select private.approve_order_approval(repeat('b', 64), '2027-01-04T11:00:00Z');
select is((select count(*)::int from public.order_events where kind = 'approval_approved') + (select count(*)::int from public.order_events where kind = 'stage' and to_stage = 'measuring' and from_stage = 'waiting_deposit'), 2, '20 approving twice writes one approval event and one stage move');
select is((select status from private.add_order_approval_note(repeat('b', 64), 'late', '2027-01-04T12:00:00Z')), 'approved', '21 a note after approval keeps the approved state');

-- 22 an order past waiting_deposit keeps its stage
select private.create_order_approval('aaaaaaaa-0000-4000-8000-0000000000c3', repeat('d', 64), '2027-01-01T10:00:00Z', null);
select private.approve_order_approval(repeat('d', 64), '2027-01-02T10:00:00Z');
select is((select stage from public.orders where id = 'aaaaaaaa-0000-4000-8000-0000000000c3'), 'sewing', '22 an order in sewing keeps its stage');

-- 23-26 anon has no way in
select pg_temp.act_anon();
select throws_ok($$ select * from public.order_approvals $$, '42501', null, '23 anon cannot read approvals');
select throws_ok($$ select * from private.open_order_approval(repeat('b', 64), now()) $$, '42501', null, '24 anon cannot call the open function');
select throws_ok($$ select * from private.approve_order_approval(repeat('b', 64), now()) $$, '42501', null, '25 anon cannot call the approve function');
select throws_ok($$ select * from private.add_order_approval_note(repeat('b', 64), 'x', now()) $$, '42501', null, '26 anon cannot call the note function');

-- 27-30 owners read their rows without the hash and cannot write or call the functions
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select is((select count(*)::int from public.order_approvals), 3, '27 owner A reads her approvals');
select throws_ok($$ select token_hash from public.order_approvals $$, '42501', null, '28 the token hash is not readable');
select throws_ok($$ select * from private.create_order_approval('aaaaaaaa-0000-4000-8000-0000000000c1', repeat('f', 64), now(), null) $$, '42501', null, '29 a signed-in user cannot call the create function');
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-000000000002');
select is((select count(*)::int from public.order_approvals), 0, '30 owner B reads none of A''s approvals');

-- 31 the API's own role can execute the four functions (the public path depends on it)
select pg_temp.reset();
select ok(
  has_function_privilege('api_app', 'private.create_order_approval(uuid, text, timestamptz, uuid)', 'execute')
  and has_function_privilege('api_app', 'private.open_order_approval(text, timestamptz)', 'execute')
  and has_function_privilege('api_app', 'private.approve_order_approval(text, timestamptz)', 'execute')
  and has_function_privilege('api_app', 'private.add_order_approval_note(text, text, timestamptz)', 'execute'),
  '31 api_app can execute the four approval functions');

select * from finish();
rollback;

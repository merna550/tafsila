-- pgTAP tests for issue #441: incoming_requests, the public write function, the daily cap and expiry. Run: pnpm db:test
begin;
select plan(19);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@t.test', 'authenticated', 'authenticated');
insert into public.workshop_profiles (owner_id, slug, display_name, request_link_enabled) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'shop-a', 'Shop A', true),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'shop-b', 'Shop B', false);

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

-- 1-3 the function stores a request for the right workshop and builds the photo paths
select is(
  (select count(*)::int from private.create_incoming_request('shop-a', '11111111-0000-4000-8000-000000000001', 'Mona', '+201001234567', 'Abaya', 'note', '2027-01-01', '{"bust": 90}', array['jpg', 'png'])),
  1, '1 a request is stored for an enabled workshop');
select is(
  (select photo_paths from public.incoming_requests where id = '11111111-0000-4000-8000-000000000001'),
  array['aaaaaaaa-0000-4000-8000-000000000001/11111111-0000-4000-8000-000000000001/1.jpg', 'aaaaaaaa-0000-4000-8000-000000000001/11111111-0000-4000-8000-000000000001/2.png'],
  '2 photo paths live under the owner and request ids');
select is(
  (select expires_at::date - created_at::date from public.incoming_requests where id = '11111111-0000-4000-8000-000000000001'),
  30, '3 a request expires after 30 days');

-- 4-5 unknown slug and link off give no row
select is((select count(*)::int from private.create_incoming_request('nobody', gen_random_uuid(), 'M', '+201001234567', 'P', null, null, null, '{}')), 0, '4 unknown slug stores nothing');
select is((select count(*)::int from private.create_incoming_request('shop-b', gen_random_uuid(), 'M', '+201001234567', 'P', null, null, null, '{}')), 0, '5 a workshop with the link off stores nothing');

-- 6-7 photo checks
select throws_ok($$ select * from private.create_incoming_request('shop-a', gen_random_uuid(), 'M', '+201001234567', 'P', null, null, null, array['jpg','jpg','jpg','jpg']) $$, 'P0001', 'REQUEST_PHOTOS_INVALID', '6 more than 3 photos is refused');
select throws_ok($$ select * from private.create_incoming_request('shop-a', gen_random_uuid(), 'M', '+201001234567', 'P', null, null, null, array['exe']) $$, 'P0001', 'REQUEST_PHOTOS_INVALID', '7 an unknown extension is refused');

-- 8 phone shape is enforced by the table
select throws_ok($$ select * from private.create_incoming_request('shop-a', gen_random_uuid(), 'M', '0100', 'P', null, null, null, '{}') $$, '23514', null, '8 a phone that is not E.164 is refused');

-- 9 the daily cap: 19 more make 20, the 21st is refused
insert into public.incoming_requests (owner_id, client_name, client_phone, piece)
  select 'aaaaaaaa-0000-4000-8000-000000000001', 'C' || i, '+201001234567', 'P' from generate_series(1, 19) i;
select throws_ok($$ select * from private.create_incoming_request('shop-a', gen_random_uuid(), 'M', '+201001234567', 'P', null, null, null, '{}') $$, 'P0001', 'REQUESTS_LIMIT_REACHED', '9 the 21st request of a day is refused');

-- 10-12 anon has no way in
select pg_temp.act_anon();
select throws_ok($$ select * from public.incoming_requests $$, '42501', null, '10 anon cannot read requests');
select throws_ok($$ insert into public.incoming_requests (owner_id, client_name, client_phone, piece) values ('aaaaaaaa-0000-4000-8000-000000000001', 'x', '+201001234567', 'p') $$, '42501', null, '11 anon cannot insert requests');
select throws_ok($$ select * from private.create_incoming_request('shop-a', gen_random_uuid(), 'M', '+201001234567', 'P', null, null, null, '{}') $$, '42501', null, '12 anon cannot call the function');

-- 13-15 owners
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select is((select count(*)::int from public.incoming_requests), 20, '13 owner A reads her 20 requests');
select throws_ok($$ select * from private.create_incoming_request('shop-a', gen_random_uuid(), 'M', '+201001234567', 'P', null, null, null, '{}') $$, '42501', null, '14 a signed-in user cannot call the function either');
select throws_ok($$ insert into public.incoming_requests (owner_id, client_name, client_phone, piece) values ('aaaaaaaa-0000-4000-8000-000000000001', 'x', '+201001234567', 'p') $$, '42501', null, '15 a signed-in user cannot insert directly');
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-000000000002');
select is((select count(*)::int from public.incoming_requests), 0, '16 owner B reads none of A''s requests');

-- 17-19 expiry
select pg_temp.reset();
update public.incoming_requests set expires_at = now() - interval '1 day', status = 'accepted'
  where id = '11111111-0000-4000-8000-000000000001';
update public.incoming_requests set expires_at = now() - interval '1 day' where client_name in ('C1', 'C2');
select is((select count(*)::int from private.expired_incoming_requests(now(), 100)), 2, '17 only unaccepted expired requests are listed');
select is(private.delete_incoming_requests((select array_agg(id) from private.expired_incoming_requests(now(), 100))), 2, '18 the job deletes them');
select is((select count(*)::int from public.incoming_requests where id = '11111111-0000-4000-8000-000000000001'), 1, '19 an accepted request is kept');

select * from finish();
rollback;

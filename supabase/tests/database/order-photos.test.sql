-- pgTAP tests for issue #436: order-photos storage policies and orders.photo_paths. Run: pnpm db:test
begin;
select plan(9);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@t.test', 'authenticated', 'authenticated');
insert into public.clients (id, owner_id, name) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A client'),
  ('bbbbbbbb-0000-4000-8000-0000000000b1', 'bbbbbbbb-0000-4000-8000-000000000002', 'B client');
insert into public.orders (id, owner_id, client_id, title) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'A order'),
  ('bbbbbbbb-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-0000000000b1', 'B order');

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

select is((select public from storage.buckets where id = 'order-photos'), false, '1 order-photos bucket exists and is private');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('order-photos', 'aaaaaaaa-0000-4000-8000-000000000001/aaaaaaaa-0000-4000-8000-0000000000c1/1.jpg') $$,
  '2 A can write a photo under own folder and own order');
select is((select count(*)::int from storage.objects where bucket_id = 'order-photos'), 1, '3 A reads own photo');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('order-photos', 'aaaaaaaa-0000-4000-8000-000000000001/bbbbbbbb-0000-4000-8000-0000000000c2/1.jpg') $$,
  '42501', null, '4 A cannot write under A id but B order id');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('order-photos', 'bbbbbbbb-0000-4000-8000-000000000002/bbbbbbbb-0000-4000-8000-0000000000c2/1.jpg') $$,
  '42501', null, '5 A cannot write under B folder');
select throws_ok(
  $$ update public.orders set photo_paths = array['a','b','c','d','e','f','g'] where id = 'aaaaaaaa-0000-4000-8000-0000000000c1' $$,
  '23514', null, '6 an order holds at most 6 photo paths');

select pg_temp.act_as('bbbbbbbb-0000-4000-8000-000000000002');
select is((select count(*)::int from storage.objects where bucket_id = 'order-photos'), 0, '7 B reads no photo of A');
select pg_temp.reset();
select is((select count(*)::int from storage.objects where bucket_id = 'order-photos'), 1, '8 the photo of A is there for the service connection');
select is((select count(*)::int from public.orders where photo_paths = '{}' and id in ('aaaaaaaa-0000-4000-8000-0000000000c1', 'bbbbbbbb-0000-4000-8000-0000000000c2')), 2, '9 photo_paths defaults to an empty list');

select * from finish();
rollback;

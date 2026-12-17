-- pgTAP tests for issue #439: portfolio_items RLS, the 24 limit, confirmation, forged order link, public function and the portfolio storage policies. Run: pnpm db:test
begin;
select plan(18);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@t.test', 'authenticated', 'authenticated');
insert into public.clients (id, owner_id, name) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A client'),
  ('bbbbbbbb-0000-4000-8000-0000000000b1', 'bbbbbbbb-0000-4000-8000-000000000002', 'B client');
insert into public.orders (id, owner_id, client_id, title) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'A order'),
  ('bbbbbbbb-0000-4000-8000-0000000000c2', 'bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-0000000000b1', 'B order');
insert into public.workshop_profiles (owner_id, slug, display_name, request_link_enabled) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'shop-a', 'Shop A', true),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'shop-b', 'Shop B', false);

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
  $$ insert into public.portfolio_items (owner_id, order_id, photo_path, caption, position, confirmed)
     values ('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000c1',
             'aaaaaaaa-0000-4000-8000-000000000001/portfolio/11111111-1111-4111-8111-111111111111.jpg', 'Hem', 0, true) $$,
  '1 A adds an item from an own order');
select throws_ok(
  $$ insert into public.portfolio_items (owner_id, order_id, photo_path, position, confirmed)
     values ('aaaaaaaa-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-0000000000c2',
             'aaaaaaaa-0000-4000-8000-000000000001/portfolio/22222222-2222-4222-8222-222222222222.jpg', 1, true) $$,
  '23503', null, '2 A cannot link an item to B order');
select throws_ok(
  $$ insert into public.portfolio_items (owner_id, photo_path, position, confirmed)
     values ('aaaaaaaa-0000-4000-8000-000000000001',
             'aaaaaaaa-0000-4000-8000-000000000001/portfolio/33333333-3333-4333-8333-333333333333.jpg', 1, false) $$,
  '23514', null, '3 the confirmation must be true');
select throws_ok(
  $$ insert into public.portfolio_items (owner_id, photo_path, position, confirmed)
     values ('aaaaaaaa-0000-4000-8000-000000000001',
             'bbbbbbbb-0000-4000-8000-000000000002/portfolio/44444444-4444-4444-8444-444444444444.jpg', 1, true) $$,
  '23514', null, '4 the photo path must be in the owner portfolio folder');
select throws_ok(
  $$ insert into public.portfolio_items (owner_id, photo_path, position, confirmed)
     values ('aaaaaaaa-0000-4000-8000-000000000001',
             'aaaaaaaa-0000-4000-8000-000000000001/portfolio/66666666-6666-4666-8666-666666666666.gif', 1, true) $$,
  '23514', null, '4b the photo path must end with an image extension');
select throws_ok(
  $$ insert into public.portfolio_items (owner_id, photo_path, position, confirmed)
     values ('bbbbbbbb-0000-4000-8000-000000000002',
             'bbbbbbbb-0000-4000-8000-000000000002/portfolio/55555555-5555-4555-8555-555555555555.jpg', 0, true) $$,
  '42501', null, '5 A cannot insert an item for B');
select throws_ok(
  $$ insert into public.portfolio_items (owner_id, photo_path, position, confirmed)
     values ('aaaaaaaa-0000-4000-8000-000000000001',
             'aaaaaaaa-0000-4000-8000-000000000001/portfolio/11111111-1111-4111-8111-111111111111.jpg', 1, true) $$,
  '23505', null, '6 the same photo is added once');

insert into public.portfolio_items (owner_id, photo_path, position, confirmed)
  select 'aaaaaaaa-0000-4000-8000-000000000001',
         'aaaaaaaa-0000-4000-8000-000000000001/portfolio/00000000-0000-4000-8000-' || lpad(n::text, 12, '0') || '.jpg', n, true
  from generate_series(1, 23) n;
select throws_ok(
  $$ insert into public.portfolio_items (owner_id, photo_path, position, confirmed)
     values ('aaaaaaaa-0000-4000-8000-000000000001',
             'aaaaaaaa-0000-4000-8000-000000000001/portfolio/99999999-9999-4999-8999-999999999999.jpg', 24, true) $$,
  '53400', null, '7 the 25th item is refused');
select throws_ok(
  $$ update public.portfolio_items set caption = 'changed' $$,
  '42501', null, '8 only the position column can be updated');
select lives_ok($$ update public.portfolio_items set position = position $$, '9 the position can be rewritten');

select pg_temp.act_as('bbbbbbbb-0000-4000-8000-000000000002');
select is((select count(*)::int from public.portfolio_items), 0, '10 B reads none of A items');
select lives_ok($$ delete from public.portfolio_items $$, '11 B deletes none of A items (checked by test 16)');

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select lives_ok(
  $$ insert into storage.objects (bucket_id, name) values ('order-photos', 'aaaaaaaa-0000-4000-8000-000000000001/portfolio/aaaaaaaa-0000-4000-8000-aaaaaaaaaaaa.jpg') $$,
  '12 A writes an upload under the own portfolio folder');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('order-photos', 'bbbbbbbb-0000-4000-8000-000000000002/portfolio/bbbbbbbb-0000-4000-8000-bbbbbbbbbbbb.jpg') $$,
  '42501', null, '13 A cannot write into the portfolio folder of B');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name) values ('order-photos', 'aaaaaaaa-0000-4000-8000-000000000001/portfolio/not-a-uuid.jpg') $$,
  '42501', null, '14 the upload name must be a uuid with an image extension');

select pg_temp.act_as('bbbbbbbb-0000-4000-8000-000000000002');
select is((select count(*)::int from storage.objects where bucket_id = 'order-photos' and name like '%/portfolio/%'), 0, '15 B reads no portfolio photo of A');

select pg_temp.reset();
select is((select count(*)::int from private.public_portfolio('shop-a')), 24, '16 the public function returns the items of a workshop whose link is on');
select is((select count(*)::int from private.public_portfolio('shop-b')), 0, '17 and nothing for a workshop whose link is off');

select * from finish();
rollback;

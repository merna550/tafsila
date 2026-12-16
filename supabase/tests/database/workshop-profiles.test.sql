-- pgTAP tests for issue #431: workshop profiles, the slug rules and lock, stats and the public read. Run: pnpm db:test
begin;
select plan(20);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@t.test', 'authenticated', 'authenticated');
insert into public.clients (id, owner_id, name) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A client 1'),
  ('aaaaaaaa-0000-4000-8000-0000000000a2', 'aaaaaaaa-0000-4000-8000-000000000001', 'A client 2');
insert into public.orders (id, owner_id, client_id, title, stage, due_date) values
  ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a1', 'on time', 'sewing', '2026-11-15'),
  ('aaaaaaaa-0000-4000-8000-0000000000c2', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a2', 'late', 'sewing', '2026-11-10'),
  ('aaaaaaaa-0000-4000-8000-0000000000c3', 'aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-0000000000a2', 'not delivered', 'sewing', '2026-11-10');
-- Two stage moves to delivered with known times (Cairo days 2026-11-15 on its due day, 2026-11-12 after its due day 11-10).
update public.orders set stage = 'delivered' where id in ('aaaaaaaa-0000-4000-8000-0000000000c1', 'aaaaaaaa-0000-4000-8000-0000000000c2');
update public.order_events set at = '2026-11-15T09:00:00+02' where order_id = 'aaaaaaaa-0000-4000-8000-0000000000c1' and kind = 'stage';
update public.order_events set at = '2026-11-12T09:00:00+02' where order_id = 'aaaaaaaa-0000-4000-8000-0000000000c2' and kind = 'stage';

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

-- 1-3 a workshop creates and reads only its own profile
insert into public.workshop_profiles (owner_id, slug, display_name) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a-workshop', 'A workshop');
select is((select count(*)::int from public.workshop_profiles), 1, '1 the owner sees her profile');
select throws_ok(
  $$insert into public.workshop_profiles (owner_id, slug, display_name) values ('bbbbbbbb-0000-4000-8000-000000000002', 'b-workshop', 'B')$$,
  '42501', null, '2 she cannot create a profile for another owner');
select pg_temp.reset();
insert into public.workshop_profiles (owner_id, slug, display_name, request_link_enabled, phone, address) values
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b-workshop', 'B workshop', true, '+201000000099', 'Secret street');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select is((select count(*)::int from public.workshop_profiles where owner_id = 'bbbbbbbb-0000-4000-8000-000000000002'), 0, '3 another workshop''s row is invisible');

-- 4-8 slug rules
select throws_ok($$update public.workshop_profiles set slug = 'ab'$$, '23514', null, '4 a slug under 3 characters is refused');
select throws_ok($$update public.workshop_profiles set slug = 'Has_Upper'$$, '23514', null, '5 a slug with other characters is refused');
select throws_ok($$update public.workshop_profiles set slug = 'admin'$$, '23514', null, '6 a reserved slug is refused');
select throws_ok($$update public.workshop_profiles set slug = 'b-workshop'$$, '23505', null, '7 a slug used by another workshop is refused');
select throws_ok($$update public.workshop_profiles set price_min_piastres = 500, price_max_piastres = 100$$, '23514', null, '8 a price range with min above max is refused');

-- 9-12 the slug is free to change until the link has been on, then it is locked
update public.workshop_profiles set slug = 'a-first-slug';
select is((select slug from public.workshop_profiles), 'a-first-slug', '9 the slug changes while the link was never on');
update public.workshop_profiles set request_link_enabled = true;
select ok((select slug_locked from public.workshop_profiles), '10 turning the link on locks the slug');
update public.workshop_profiles set request_link_enabled = false;
select throws_ok($$update public.workshop_profiles set slug = 'a-other-slug'$$, '42501', 'WORKSHOP_SLUG_LOCKED', '11 a locked slug cannot change even with the link off');
select lives_ok($$update public.workshop_profiles set bio = 'still editable'$$, '12 other fields stay editable');

-- 13 nobody deletes through the API role
select throws_ok($$delete from public.workshop_profiles$$, '42501', null, '13 a user cannot delete a profile');

-- 14-15 private functions are closed to users and anon
select throws_ok($$select * from private.public_workshop('b-workshop')$$, '42501', null, '14 a signed-in user cannot call the public read function');
select throws_ok($$select * from private.workshop_stats('aaaaaaaa-0000-4000-8000-000000000001')$$, '42501', null, '15 a signed-in user cannot call the stats function');
select pg_temp.reset();

-- 16-18 stats: two delivered orders, one on its due day (on time) and one two days late; the third is still in sewing
select is((select delivered_pieces from private.workshop_stats('aaaaaaaa-0000-4000-8000-000000000001')), 2, '16 delivered pieces count the orders at delivered');
select is((select clients_count from private.workshop_stats('aaaaaaaa-0000-4000-8000-000000000001')), 2, '17 clients are counted');
select is((select on_time_percent from private.workshop_stats('aaaaaaaa-0000-4000-8000-000000000001')), 50, '18 on-time percent: one of two delivered by its due date');

-- 19-20 the public read: link on gives the card without phone or address, link off gives nothing
select is((select (to_jsonb(p) ? 'phone') or (to_jsonb(p) ? 'address') from private.public_workshop('b-workshop') p), false, '19 the public card has no phone or address');
select is((select count(*)::int from private.public_workshop('a-first-slug')), 0, '20 a workshop whose link is off is not public');

select * from finish();
rollback;

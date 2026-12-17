-- pgTAP tests for issue #449: workshop_reports and workshop_report_counters access, shape rules and immutability. Run: pnpm db:test
begin;
select plan(14);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@t.test', 'authenticated', 'authenticated');
insert into public.clients (id, owner_id, name) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A client'),
  ('bbbbbbbb-0000-4000-8000-0000000000b1', 'bbbbbbbb-0000-4000-8000-000000000002', 'B client');
insert into public.workshop_reports (id, owner_id, year, seq, kind, from_day, to_day, include, created_by) values
  ('bbbbbbbb-0000-4000-8000-0000000000f2', 'bbbbbbbb-0000-4000-8000-000000000002', 2026, 1, 'workshop_income',
   '2026-12-01', '2026-12-31', '{}', 'bbbbbbbb-0000-4000-8000-000000000002');

create function pg_temp.act_as(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
grant execute on function pg_temp.act_as(uuid) to public;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');

select lives_ok(
  $$ insert into public.workshop_reports (owner_id, year, seq, kind, client_id, from_day, to_day, include, created_by)
     values ('aaaaaaaa-0000-4000-8000-000000000001', 2026, 1, 'client_statement', 'aaaaaaaa-0000-4000-8000-0000000000a1',
             '2026-12-01', '2026-12-31', '{}', 'aaaaaaaa-0000-4000-8000-000000000001') $$,
  '1 A logs a report for own client');
select is((select count(*)::int from public.workshop_reports), 1, '2 A sees only own reports');
select throws_ok(
  $$ insert into public.workshop_reports (owner_id, year, seq, kind, from_day, to_day, include, created_by)
     values ('aaaaaaaa-0000-4000-8000-000000000001', 2026, 1, 'workshop_income', '2026-12-01', '2026-12-31', '{}',
             'aaaaaaaa-0000-4000-8000-000000000001') $$,
  '23505', null, '3 a number is never reused');
select throws_ok(
  $$ insert into public.workshop_reports (owner_id, year, seq, kind, client_id, from_day, to_day, include, created_by)
     values ('aaaaaaaa-0000-4000-8000-000000000001', 2026, 2, 'client_statement', 'bbbbbbbb-0000-4000-8000-0000000000b1',
             '2026-12-01', '2026-12-31', '{}', 'aaaaaaaa-0000-4000-8000-000000000001') $$,
  '23503', null, '4 a report cannot point at another workshop client');
select throws_ok(
  $$ insert into public.workshop_reports (owner_id, year, seq, kind, from_day, to_day, include, created_by)
     values ('bbbbbbbb-0000-4000-8000-000000000002', 2026, 2, 'workshop_income', '2026-12-01', '2026-12-31', '{}',
             'aaaaaaaa-0000-4000-8000-000000000001') $$,
  '42501', null, '5 A cannot write a row owned by B');
select throws_ok(
  $$ insert into public.workshop_reports (owner_id, year, seq, kind, from_day, to_day, include, created_by)
     values ('aaaaaaaa-0000-4000-8000-000000000001', 2026, 3, 'workshop_income', '2026-12-01', '2026-12-31', '{}',
             'bbbbbbbb-0000-4000-8000-000000000002') $$,
  '42501', null, '6 created_by must be the caller');
select throws_ok(
  $$ insert into public.workshop_reports (owner_id, year, seq, kind, from_day, to_day, include, created_by)
     values ('aaaaaaaa-0000-4000-8000-000000000001', 2026, 3, 'workshop_income', '2026-12-31', '2026-12-01', '{}',
             'aaaaaaaa-0000-4000-8000-000000000001') $$,
  '23514', null, '7 the period must not be reversed');
select throws_ok(
  $$ insert into public.workshop_reports (owner_id, year, seq, kind, from_day, to_day, include, created_by)
     values ('aaaaaaaa-0000-4000-8000-000000000001', 2026, 3, 'workshop_income', '2025-01-01', '2026-01-02', '{}',
             'aaaaaaaa-0000-4000-8000-000000000001') $$,
  '23514', null, '8 the period is at most 366 days');
select throws_ok(
  $$ insert into public.workshop_reports (owner_id, year, seq, kind, from_day, to_day, include, created_by)
     values ('aaaaaaaa-0000-4000-8000-000000000001', 2026, 3, 'team_production', '2026-12-01', '2026-12-31', '{}',
             'aaaaaaaa-0000-4000-8000-000000000001') $$,
  '23514', null, '9 team_production is not a kind yet');
select throws_ok(
  $$ update public.workshop_reports set sent_via = 'print' $$,
  '42501', null, '10 the log cannot be updated');
select throws_ok(
  $$ delete from public.workshop_reports $$,
  '42501', null, '11 the log cannot be deleted');
select lives_ok(
  $$ insert into public.workshop_report_counters (owner_id, year, last_no)
     values ('aaaaaaaa-0000-4000-8000-000000000001', 2026, 1)
     on conflict (owner_id, year) do update set last_no = public.workshop_report_counters.last_no + 1 $$,
  '12 A advances own counter');
select throws_ok(
  $$ insert into public.workshop_report_counters (owner_id, year, last_no)
     values ('bbbbbbbb-0000-4000-8000-000000000002', 2027, 1) $$,
  '42501', null, '13 A cannot write B counter');
select is((select count(*)::int from public.workshop_report_counters), 1, '14 A sees only own counters');

select * from finish();
rollback;

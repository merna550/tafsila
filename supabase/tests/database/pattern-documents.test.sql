-- pgTAP tests for issue #549: pattern documents and their versions (RLS, locked columns, links, cascades). Run: pnpm db:test
begin;
select plan(24);

insert into auth.users (id, email, aud, role) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'a@t.test', 'authenticated', 'authenticated'),
  ('bbbbbbbb-0000-4000-8000-000000000002', 'b@t.test', 'authenticated', 'authenticated');
insert into public.designs (id, owner_id, category, title) values
  ('aaaaaaaa-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-000000000001', 'dress', 'A dress'),
  ('bbbbbbbb-0000-4000-8000-0000000000d2', 'bbbbbbbb-0000-4000-8000-000000000002', 'dress', 'B dress');
insert into public.pattern_versions (id, design_id, owner_id, version_no, spec, measurements, ease_profile, engine_version, validation_status, input_hash) values
  ('aaaaaaaa-0000-4000-8000-0000000000e1', 'aaaaaaaa-0000-4000-8000-0000000000d1', 'aaaaaaaa-0000-4000-8000-000000000001', 1, '{}', '{}', 'regular', '1', 'pass', 'a'),
  ('bbbbbbbb-0000-4000-8000-0000000000e2', 'bbbbbbbb-0000-4000-8000-0000000000d2', 'bbbbbbbb-0000-4000-8000-000000000002', 1, '{}', '{}', 'regular', '1', 'pass', 'b');
insert into public.pattern_documents (id, owner_id, title, origin_kind, document) values
  ('bbbbbbbb-0000-4000-8000-0000000000f2', 'bbbbbbbb-0000-4000-8000-000000000002', 'B drawing', 'blank', '{"n": 1}');
insert into public.pattern_document_versions (id, document_id, owner_id, version_no, kind, document) values
  ('bbbbbbbb-0000-4000-8000-0000000000a2', 'bbbbbbbb-0000-4000-8000-0000000000f2', 'bbbbbbbb-0000-4000-8000-000000000002', 1, 'start', '{"n": 1}');

create function pg_temp.act_as(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
grant execute on function pg_temp.act_as(uuid) to public;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');

-- 1-3 the owner makes a document from her version, and versions of it
select lives_ok($$insert into public.pattern_documents (id, owner_id, title, category, origin_kind, source_version_id, document) values
  ('aaaaaaaa-0000-4000-8000-0000000000f1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A pattern', 'dress', 'engine', 'aaaaaaaa-0000-4000-8000-0000000000e1', '{"n": 1}')$$,
  '1 the owner stores a document made from her version');
select lives_ok($$insert into public.pattern_document_versions (id, document_id, owner_id, version_no, kind, document) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-0000000000f1', 'aaaaaaaa-0000-4000-8000-000000000001', 1, 'start', '{"n": 1}'),
  ('aaaaaaaa-0000-4000-8000-0000000000a3', 'aaaaaaaa-0000-4000-8000-0000000000f1', 'aaaaaaaa-0000-4000-8000-000000000001', 2, 'auto', '{"n": 2}')$$,
  '2 the owner stores versions');
select lives_ok($$update public.pattern_documents set title = 'New', category = null, document = '{"n": 2}', revision = 2, last_version_no = 2, updated_at = now()
  where id = 'aaaaaaaa-0000-4000-8000-0000000000f1'$$, '3 the owner replaces the working copy');

-- 4-8 columns that never change
select throws_ok($$update public.pattern_documents set owner_id = 'bbbbbbbb-0000-4000-8000-000000000002'$$, '42501', null, '4 the owner of a document cannot change');
select throws_ok($$update public.pattern_documents set origin_kind = 'blank'$$, '42501', null, '5 the origin cannot change');
select throws_ok($$update public.pattern_documents set source_version_id = null$$, '42501', null, '6 the source version cannot change');
select throws_ok($$update public.pattern_document_versions set document = '{}'$$, '42501', null, '7 a version cannot change');
select throws_ok($$update public.pattern_document_versions set kind = 'auto'$$, '42501', null, '8 the kind of a version cannot change');

-- 9-15 another workshop
select is((select count(*)::int from public.pattern_documents where id = 'bbbbbbbb-0000-4000-8000-0000000000f2'), 0, '9 another workshop document is invisible');
select is((select count(*)::int from public.pattern_document_versions where id = 'bbbbbbbb-0000-4000-8000-0000000000a2'), 0, '10 another workshop version is invisible');
select throws_ok($$insert into public.pattern_documents (owner_id, title, origin_kind, document) values
  ('bbbbbbbb-0000-4000-8000-000000000002', 'Forged', 'blank', '{}')$$, '42501', null, '11 a document for another owner is refused');
select throws_ok($$insert into public.pattern_document_versions (document_id, owner_id, version_no, kind, document) values
  ('bbbbbbbb-0000-4000-8000-0000000000f2', 'bbbbbbbb-0000-4000-8000-000000000002', 9, 'auto', '{}')$$, '42501', null, '12 a version for another owner is refused');
select throws_ok($$insert into public.pattern_document_versions (document_id, owner_id, version_no, kind, document) values
  ('bbbbbbbb-0000-4000-8000-0000000000f2', 'aaaaaaaa-0000-4000-8000-000000000001', 9, 'auto', '{}')$$, '23503', null, '13 a version of another workshop document is refused');
select throws_ok($$insert into public.pattern_documents (owner_id, title, origin_kind, source_version_id, document) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Forged', 'engine', 'bbbbbbbb-0000-4000-8000-0000000000e2', '{}')$$, '23503', null, '14 a source version of another workshop is refused');
delete from public.pattern_documents where id = 'bbbbbbbb-0000-4000-8000-0000000000f2';
update public.pattern_documents set title = 'Forged' where id = 'bbbbbbbb-0000-4000-8000-0000000000f2';
reset role;
select is((select title from public.pattern_documents where id = 'bbbbbbbb-0000-4000-8000-0000000000f2'), 'B drawing', '15 another workshop document cannot be renamed or deleted');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');

-- 16-17 the size limit counts the stored text, not the request
select throws_ok($$insert into public.pattern_documents (owner_id, title, origin_kind, document) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Huge', 'blank', (select jsonb_agg(1e-300::numeric) from generate_series(1, 20000)))$$, '23514', null, '16 a document with huge numbers is refused');
select throws_ok($$insert into public.pattern_document_versions (document_id, owner_id, version_no, kind, document) values
  ('aaaaaaaa-0000-4000-8000-0000000000f1', 'aaaaaaaa-0000-4000-8000-000000000001', 9, 'auto', (select jsonb_agg(1e-300::numeric) from generate_series(1, 20000)))$$, '23514', null, '17 so is such a version');

-- 18-19 the first version stays, others can go
delete from public.pattern_document_versions where document_id = 'aaaaaaaa-0000-4000-8000-0000000000f1';
select is((select array_agg(kind) from public.pattern_document_versions where document_id = 'aaaaaaaa-0000-4000-8000-0000000000f1'), array['start'], '18 deleting versions leaves the first one');
select throws_ok($$insert into public.pattern_document_versions (document_id, owner_id, version_no, kind, document) values
  ('aaaaaaaa-0000-4000-8000-0000000000f1', 'aaaaaaaa-0000-4000-8000-000000000001', 1, 'auto', '{}')$$, '23505', null, '19 a version number is used once');

-- 20 an admin sees nothing: a label can hold a client's name
reset role;
update public.profiles set role = 'admin' where id = 'bbbbbbbb-0000-4000-8000-000000000002';
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-000000000002');
select is((select count(*)::int from public.pattern_documents where owner_id <> 'bbbbbbbb-0000-4000-8000-000000000002'), 0, '20 an admin cannot read a workshop document');

-- 21-22 deleting the design keeps the drawing
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
delete from public.designs where id = 'aaaaaaaa-0000-4000-8000-0000000000d1';
select is((select count(*)::int from public.pattern_documents where id = 'aaaaaaaa-0000-4000-8000-0000000000f1'), 1, '21 the document stays when its design is deleted');
select is((select source_version_id from public.pattern_documents where id = 'aaaaaaaa-0000-4000-8000-0000000000f1'), null, '22 its link is cleared');

-- 23-24 cascades, the first version included
delete from public.pattern_documents where id = 'aaaaaaaa-0000-4000-8000-0000000000f1';
reset role;
select is((select count(*)::int from public.pattern_document_versions where document_id = 'aaaaaaaa-0000-4000-8000-0000000000f1'), 0, '23 a document takes its versions with it');
delete from auth.users where id = 'bbbbbbbb-0000-4000-8000-000000000002';
select is((select count(*)::int from public.pattern_documents d full join public.pattern_document_versions v on v.document_id = d.id
  where 'bbbbbbbb-0000-4000-8000-000000000002' in (d.owner_id, v.owner_id)), 0, '24 deleting the account removes documents and versions');

select * from finish();
rollback;

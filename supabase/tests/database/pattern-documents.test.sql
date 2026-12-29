-- pgTAP tests for issue #549: pattern documents and their versions (RLS, locked columns, guards, links, cascades). Run: pnpm db:test
begin;
select plan(48);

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
  ('bbbbbbbb-0000-4000-8000-0000000000f2', 'bbbbbbbb-0000-4000-8000-000000000002', 'B drawing', 'blank', '{"n": 1, "origin": {"kind": "blank"}}');
insert into public.pattern_document_versions (id, document_id, owner_id, version_no, kind, document) values
  ('bbbbbbbb-0000-4000-8000-0000000000a2', 'bbbbbbbb-0000-4000-8000-0000000000f2', 'bbbbbbbb-0000-4000-8000-000000000002', 1, 'start', '{"n": 1, "origin": {"kind": "blank"}}');

create function pg_temp.act_as(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
create function pg_temp.keep(p_kind text, p_times int) returns void language plpgsql as $$
begin
  for i in 1..p_times loop
    update public.pattern_documents set last_version_no = last_version_no + 1 where id = 'aaaaaaaa-0000-4000-8000-0000000000f1';
    insert into public.pattern_document_versions (document_id, owner_id, version_no, kind, document)
      select d.id, d.owner_id, d.last_version_no, p_kind, d.document from public.pattern_documents d where d.id = 'aaaaaaaa-0000-4000-8000-0000000000f1';
  end loop;
end $$;
grant execute on function pg_temp.act_as(uuid) to public;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');

-- 1-3 the owner makes a document from her version, and versions of it
select lives_ok($$insert into public.pattern_documents (id, owner_id, title, category, origin_kind, source_version_id, document) values
  ('aaaaaaaa-0000-4000-8000-0000000000f1', 'aaaaaaaa-0000-4000-8000-000000000001', 'A pattern', 'dress', 'engine', 'aaaaaaaa-0000-4000-8000-0000000000e1', '{"n": 1, "origin": {"kind": "engine"}}')$$,
  '1 the owner stores a document made from her version');
select lives_ok($$insert into public.pattern_document_versions (id, document_id, owner_id, version_no, kind, document) values
  ('aaaaaaaa-0000-4000-8000-0000000000a1', 'aaaaaaaa-0000-4000-8000-0000000000f1', 'aaaaaaaa-0000-4000-8000-000000000001', 1, 'start', '{"n": 1, "origin": {"kind": "engine"}}')$$, '2 the owner stores the first version');
select lives_ok($$update public.pattern_documents set title = 'New', category = null, document = '{"n": 2, "origin": {"kind": "engine"}}', revision = 2, last_version_no = 2, updated_at = now()
  where id = 'aaaaaaaa-0000-4000-8000-0000000000f1'$$, '3 the owner replaces the working copy');
insert into public.pattern_document_versions (id, document_id, owner_id, version_no, kind, document) values
  ('aaaaaaaa-0000-4000-8000-0000000000a3', 'aaaaaaaa-0000-4000-8000-0000000000f1', 'aaaaaaaa-0000-4000-8000-000000000001', 2, 'auto', '{"n": 2, "origin": {"kind": "engine"}}');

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
  ('bbbbbbbb-0000-4000-8000-000000000002', 'Forged', 'blank', '{"n": 1, "origin": {"kind": "blank"}}')$$, '42501', null, '11 a document for another owner is refused');
select throws_ok($$insert into public.pattern_document_versions (document_id, owner_id, version_no, kind, document) values
  ('bbbbbbbb-0000-4000-8000-0000000000f2', 'bbbbbbbb-0000-4000-8000-000000000002', 9, 'auto', '{}')$$, '42501', null, '12 a version for another owner is refused');
select throws_ok($$insert into public.pattern_document_versions (document_id, owner_id, version_no, kind, document) values
  ('bbbbbbbb-0000-4000-8000-0000000000f2', 'aaaaaaaa-0000-4000-8000-000000000001', 9, 'auto', '{}')$$, '23503', null, '13 a version of another workshop document is refused');
select throws_ok($$insert into public.pattern_documents (owner_id, title, origin_kind, source_version_id, document) values
  ('aaaaaaaa-0000-4000-8000-000000000001', 'Forged', 'engine', 'bbbbbbbb-0000-4000-8000-0000000000e2', '{"n": 1, "origin": {"kind": "engine"}}')$$, '23503', null, '14 a source version of another workshop is refused');
delete from public.pattern_documents where id = 'bbbbbbbb-0000-4000-8000-0000000000f2';
update public.pattern_documents set title = 'Forged' where id = 'bbbbbbbb-0000-4000-8000-0000000000f2';
reset role;
select is((select title from public.pattern_documents where id = 'bbbbbbbb-0000-4000-8000-0000000000f2'), 'B drawing', '15 another workshop document cannot be renamed or deleted');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');

-- 16 the size limit counts the stored text, not the request
select throws_ok($$insert into public.pattern_documents (owner_id, title, origin_kind, document) values ('aaaaaaaa-0000-4000-8000-000000000001', 'Huge', 'blank', jsonb_build_object('origin', '{"kind": "blank"}'::jsonb, 'n', (select jsonb_agg(1e-300::numeric) from generate_series(1, 20000))))$$, '23514', null, '16 a document with huge numbers is refused');

-- 17-19 another workshop's version cannot be deleted, and the first version stays
delete from public.pattern_document_versions where id = 'bbbbbbbb-0000-4000-8000-0000000000a2';
delete from public.pattern_document_versions where owner_id = 'bbbbbbbb-0000-4000-8000-000000000002';
reset role;
select is((select count(*)::int from public.pattern_document_versions where id = 'bbbbbbbb-0000-4000-8000-0000000000a2'), 1, '17 another workshop first version cannot be deleted');
update public.pattern_documents set last_version_no = 2 where id = 'bbbbbbbb-0000-4000-8000-0000000000f2';
insert into public.pattern_document_versions (id, document_id, owner_id, version_no, kind, document)
  select 'bbbbbbbb-0000-4000-8000-0000000000a4', d.id, d.owner_id, 2, 'manual', d.document
  from public.pattern_documents d where d.id = 'bbbbbbbb-0000-4000-8000-0000000000f2';
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
delete from public.pattern_document_versions where id = 'bbbbbbbb-0000-4000-8000-0000000000a4';
reset role;
select is((select count(*)::int from public.pattern_document_versions where id = 'bbbbbbbb-0000-4000-8000-0000000000a4'), 1, '18 nor a version that its owner may delete');
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
delete from public.pattern_document_versions where document_id = 'aaaaaaaa-0000-4000-8000-0000000000f1';
select is((select array_agg(kind) from public.pattern_document_versions where document_id = 'aaaaaaaa-0000-4000-8000-0000000000f1'), array['start'], '19 deleting versions leaves the first one');

-- 20-32 the guards hold for a direct call, which reaches the tables as the same role as the API
select throws_ok($$update public.pattern_documents set document = '{"n": 9, "origin": {"kind": "engine"}}', revision = 2 where id = 'aaaaaaaa-0000-4000-8000-0000000000f1'$$, '23514', 'revision or version number out of order', '20 a change without a new revision is refused');
select throws_ok($$update public.pattern_documents set document = '{"n": 9, "origin": {"kind": "engine"}}', revision = 9 where id = 'aaaaaaaa-0000-4000-8000-0000000000f1'$$, '23514', 'revision or version number out of order', '21 the revision cannot jump');
select throws_ok($$update public.pattern_documents set revision = 3 where id = 'aaaaaaaa-0000-4000-8000-0000000000f1'$$, '23514', 'revision or version number out of order', '22 the revision cannot move without a change');
select throws_ok($$update public.pattern_documents set last_version_no = 9 where id = 'aaaaaaaa-0000-4000-8000-0000000000f1'$$, '23514', 'revision or version number out of order', '23 the version number cannot jump');
select throws_ok($$update public.pattern_documents set document = '{"n": 3, "origin": {"kind": "blank"}}', revision = 3 where id = 'aaaaaaaa-0000-4000-8000-0000000000f1'$$, '23514', 'the origin cannot change', '24 the kind of the origin inside the document cannot change');
select throws_ok($$update public.pattern_documents set document = '{"n": 3, "origin": {"kind": "engine", "versionId": "x"}}', revision = 3 where id = 'aaaaaaaa-0000-4000-8000-0000000000f1'$$, '23514', 'the origin cannot change', '25 nor any other part of the origin');
select lives_ok($$update public.pattern_documents set document = '{"n": 3, "origin": {"kind": "engine", "detached": true}}', revision = 3 where id = 'aaaaaaaa-0000-4000-8000-0000000000f1'$$, '26 it may become detached');
select lives_ok($$update public.pattern_documents set document = '{"n": 4, "origin": {"kind": "engine"}}', revision = 4 where id = 'aaaaaaaa-0000-4000-8000-0000000000f1'$$, '27 and return to the origin of a kept version');
select throws_ok($$insert into public.pattern_documents (owner_id, title, origin_kind, document) values ('aaaaaaaa-0000-4000-8000-000000000001', 'Forged', 'blank', '{"n": 1, "origin": {"kind": "engine"}}')$$, '23514', null, '28 the origin column tells the truth about the document');
select throws_ok($$insert into public.pattern_documents (owner_id, title, origin_kind, document, revision) values ('aaaaaaaa-0000-4000-8000-000000000001', 'Forged', 'blank', '{"n": 1, "origin": {"kind": "blank"}}', 5)$$, '23514', 'a document starts at revision 1', '29 a document starts at revision 1');
select throws_ok($$insert into public.pattern_document_versions (document_id, owner_id, version_no, kind, document) values ('aaaaaaaa-0000-4000-8000-0000000000f1', 'aaaaaaaa-0000-4000-8000-000000000001', 2, 'manual', '{"n": 99, "origin": {"kind": "engine"}}')$$, '23514', 'a version is a copy of the working copy', '30 a version is a copy of the working copy');
select throws_ok($$insert into public.pattern_document_versions (document_id, owner_id, version_no, kind, document) values ('aaaaaaaa-0000-4000-8000-0000000000f1', 'aaaaaaaa-0000-4000-8000-000000000001', 7, 'manual', '{"n": 4, "origin": {"kind": "engine"}}')$$, '23514', 'a version is a copy of the working copy', '31 a version takes the newest number');
select throws_ok($$insert into public.pattern_document_versions (document_id, owner_id, version_no, kind, document) values ('aaaaaaaa-0000-4000-8000-0000000000f1', 'aaaaaaaa-0000-4000-8000-000000000001', 2, 'start', '{"n": 4, "origin": {"kind": "engine"}}')$$, '23514', 'a version is a copy of the working copy', '32 there is one first version');

-- 33-36 how many versions
select lives_ok($$select pg_temp.keep('manual', 50)$$, '33 50 manual versions fit');
select throws_ok($$select pg_temp.keep('manual', 1)$$, '23514', 'too many versions', '34 the 51st is refused');
select lives_ok($$select pg_temp.keep('auto', 21)$$, '35 21 auto versions fit for the moment of a save');
select throws_ok($$select pg_temp.keep('auto', 1)$$, '23514', 'too many versions', '36 the 22nd is refused');

-- 37-43 a full workshop
reset role;
create or replace function private.pattern_limits(out max_bytes bigint, out max_documents int)
  language sql immutable set search_path = '' as $$ select 100::bigint, 5000 $$;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select throws_ok($$insert into public.pattern_documents (owner_id, title, origin_kind, document) values ('aaaaaaaa-0000-4000-8000-000000000001', 'More', 'blank', '{"n": 1, "origin": {"kind": "blank"}}')$$, '23514', 'pattern storage is full', '37 a full workshop cannot add a document');
select throws_ok($$delete from public.pattern_document_versions where kind = 'manual'; select pg_temp.keep('manual', 1)$$, '23514', 'pattern storage is full', '38 nor a version');
select throws_ok($$update public.pattern_documents set document = '{"n": 12345, "origin": {"kind": "engine"}}', revision = 5 where id = 'aaaaaaaa-0000-4000-8000-0000000000f1'$$, '23514', 'pattern storage is full', '39 nor make a document larger');
select lives_ok($$update public.pattern_documents set document = '{"n": 5, "origin": {"kind": "engine"}}', revision = 5 where id = 'aaaaaaaa-0000-4000-8000-0000000000f1'$$, '40 it can make one smaller or keep its size');
reset role;
create or replace function private.pattern_limits(out max_bytes bigint, out max_documents int)
  language sql immutable set search_path = '' as $$ select 100000000::bigint, 2 $$;
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
select throws_ok($$insert into public.pattern_documents (owner_id, title, origin_kind, document)
  select 'aaaaaaaa-0000-4000-8000-000000000001', 'Many', 'blank', '{"n": 1, "origin": {"kind": "blank"}}' from generate_series(1, 2)$$, '23514', 'too many documents', '41 the number of documents is limited inside one statement too');
select is(has_function_privilege('authenticated', 'private.pattern_storage_full(uuid)', 'execute'), false, '42 a user cannot ask how much another workshop stores');
select throws_ok($$insert into public.pattern_documents (owner_id, title, origin_kind, document) values ('bbbbbbbb-0000-4000-8000-000000000002', 'Probe', 'blank', '{"origin": {"kind": "blank"}}')$$, '42501', null, '43 a guard says nothing about another workshop');

-- 44 an admin sees nothing: a label can hold a client's name
reset role;
update public.profiles set role = 'admin' where id = 'bbbbbbbb-0000-4000-8000-000000000002';
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-000000000002');
select is((select count(*)::int from public.pattern_documents where owner_id <> 'bbbbbbbb-0000-4000-8000-000000000002'), 0, '44 an admin cannot read a workshop document');

-- 45-46 deleting the design keeps the drawing
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
delete from public.designs where id = 'aaaaaaaa-0000-4000-8000-0000000000d1';
select is((select count(*)::int from public.pattern_documents where id = 'aaaaaaaa-0000-4000-8000-0000000000f1'), 1, '45 the document stays when its design is deleted');
select is((select source_version_id from public.pattern_documents where id = 'aaaaaaaa-0000-4000-8000-0000000000f1'), null, '46 its link is cleared');

-- 47-48 cascades, the first version included
delete from public.pattern_documents where id = 'aaaaaaaa-0000-4000-8000-0000000000f1';
reset role;
select is((select count(*)::int from public.pattern_document_versions where document_id = 'aaaaaaaa-0000-4000-8000-0000000000f1'), 0, '47 a document takes its versions with it');
delete from auth.users where id = 'bbbbbbbb-0000-4000-8000-000000000002';
select is((select count(*)::int from public.pattern_documents d full join public.pattern_document_versions v on v.document_id = d.id
  where 'bbbbbbbb-0000-4000-8000-000000000002' in (d.owner_id, v.owner_id)), 0, '48 deleting the account removes documents and versions');

select * from finish();
rollback;

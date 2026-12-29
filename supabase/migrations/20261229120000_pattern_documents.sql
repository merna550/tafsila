-- Pattern editor storage (issue #549, SRS FR-EDIT-04, ADR-549): the editable document of a workshop and its versions.
-- `pattern_documents.document` is the working copy that autosave replaces; a version is a whole copy that never changes.
-- Same-owner composite foreign keys (the ADR-427 pattern). There is no admin read policy: the labels of a document can hold a
-- client's name, and design sharing (#369) covers specs and photos only.

-- ------------------------------------------------------- pattern_documents
create table public.pattern_documents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  -- Copies of document.title and document.category for the list.
  title text not null check (length(title) between 1 and 120),
  category text check (length(category) between 1 and 40),
  origin_kind text not null check (origin_kind in ('blank', 'engine', 'import', 'photo')),
  source_version_id uuid,
  document jsonb not null,
  -- Grows by one with every change; a save names the revision it was based on, so two open pages cannot overwrite each other.
  revision int not null default 1 check (revision >= 1),
  -- Only grows, so a deleted version number is never used again.
  last_version_no int not null default 1 check (last_version_no >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  -- Deleting the design keeps the drawing and clears the link.
  constraint pattern_documents_source_version_fk foreign key (source_version_id, owner_id)
    references public.pattern_versions (id, owner_id) on delete set null (source_version_id),
  -- 20% above the 1 MB the API accepts, because jsonb text has spaces. It also stops numbers such as 1e-300, which are short
  -- in a request and 300 characters here.
  constraint pattern_documents_document_size check (octet_length(document::text) <= 1500000)
);
comment on table public.pattern_documents is 'Editable pattern documents (docs/engine/pattern-document.md): the working copy that autosave replaces.';
create index pattern_documents_owner_updated_idx on public.pattern_documents (owner_id, updated_at desc);
create index pattern_documents_source_version_idx on public.pattern_documents (source_version_id)
  where source_version_id is not null;

alter table public.pattern_documents enable row level security;
revoke all on public.pattern_documents from anon, authenticated;
grant select, insert, delete on public.pattern_documents to authenticated;
-- The owner, the origin and the source version never change after the insert.
grant update (title, category, document, revision, last_version_no, updated_at)
  on public.pattern_documents to authenticated;

create policy pattern_documents_owner on public.pattern_documents
  for all to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('patterns'))::uuid[])))
  with check (owner_id = any (((select private.workshop_owner_ids('patterns'))::uuid[])));

-- ----------------------------------------------- pattern_document_versions
create table public.pattern_document_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null,
  owner_id uuid not null default auth.uid(),
  version_no int not null check (version_no >= 1),
  -- start: the first state; auto: kept by the system while editing; manual: kept by the user.
  kind text not null check (kind in ('start', 'auto', 'manual')),
  document jsonb not null,
  created_at timestamptz not null default now(),
  unique (document_id, version_no),
  constraint pattern_document_versions_document_fk foreign key (document_id, owner_id)
    references public.pattern_documents (id, owner_id) on delete cascade,
  constraint pattern_document_versions_document_size check (octet_length(document::text) <= 1500000)
);
comment on table public.pattern_document_versions is 'Whole copies of a pattern document. Never updated; the API keeps the newest 20 auto versions.';

alter table public.pattern_document_versions enable row level security;
revoke all on public.pattern_document_versions from anon, authenticated;
-- No update privilege: a version is only made, read and deleted.
grant select, insert, delete on public.pattern_document_versions to authenticated;

create policy pattern_document_versions_select on public.pattern_document_versions
  for select to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('patterns'))::uuid[])));
create policy pattern_document_versions_insert on public.pattern_document_versions
  for insert to authenticated
  with check (owner_id = any (((select private.workshop_owner_ids('patterns'))::uuid[])));
-- The first state can always be restored, so nobody deletes it alone; it goes with its document (cascades skip RLS).
create policy pattern_document_versions_delete on public.pattern_document_versions
  for delete to authenticated
  using (
    kind <> 'start' and owner_id = any (((select private.workshop_owner_ids('patterns'))::uuid[]))
  );

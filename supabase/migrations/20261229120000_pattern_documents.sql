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
  constraint pattern_documents_document_size check (octet_length(document::text) <= 1500000),
  constraint pattern_documents_origin_kind check (document -> 'origin' ->> 'kind' is not distinct from origin_kind)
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

-- ------------------------------------------------------------ guards
-- The API and a direct PostgREST call both write as `authenticated`, so the limits and the revision lock live here and a
-- caller who skips the API meets them too. The API turns the constraint names below into its own error codes.

/** Most compressed bytes (a fifth of the free plan) and most documents of one workshop. */
create function private.pattern_limits(out max_bytes bigint, out max_documents int)
language sql
immutable
set search_path = ''
as $$ select 100000000::bigint, 5000 $$;

/** True when a workshop stores too much to add more. It reads the stored sizes only, never the documents. */
create function private.pattern_storage_full(p_owner_id uuid)
returns boolean
language sql
volatile
security definer
set search_path = ''
as $$
  select (select coalesce(sum(pg_column_size(d.document)), 0) from public.pattern_documents d where d.owner_id = p_owner_id)
    + (select coalesce(sum(pg_column_size(v.document)), 0)
       from public.pattern_documents d join public.pattern_document_versions v on v.document_id = d.id
       where d.owner_id = p_owner_id)
    > (select l.max_bytes from private.pattern_limits() l);
$$;

/**
 * Guards a document: it starts at revision 1, every change of the content raises the revision by one, the origin stays
 * (it may become detached, or return to the origin of a kept version), and a full workshop may only make it smaller.
 */
create function private.guard_pattern_document()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Row level security refuses this row after the trigger; say nothing about the other workshop before that.
  if auth.uid() is not null and not private.workshop_can(new.owner_id, 'patterns') then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if new.last_version_no not in (old.last_version_no, old.last_version_no + 1)
      or new.revision <> old.revision + (new.document is distinct from old.document)::int then
      raise exception 'revision or version number out of order'
        using errcode = '23514', constraint = 'pattern_documents_revision_order';
    end if;
    if new.document is not distinct from old.document then
      return new;
    end if;
    if new.document -> 'origin' is distinct from old.document -> 'origin'
      and new.document -> 'origin' is distinct from (old.document -> 'origin') || '{"detached": true}'
      and not exists (
        select 1 from public.pattern_document_versions v
        where v.document_id = new.id and v.document -> 'origin' = new.document -> 'origin'
      ) then
      raise exception 'the origin cannot change' using errcode = '23514', constraint = 'pattern_documents_origin_locked';
    end if;
  elsif new.revision <> 1 or new.last_version_no <> 1 then
    raise exception 'a document starts at revision 1'
      using errcode = '23514', constraint = 'pattern_documents_revision_order';
  end if;

  -- One writer at a time per workshop, so parallel calls cannot pass the limits together.
  perform pg_advisory_xact_lock(hashtext('patterns:' || new.owner_id::text));
  if tg_op = 'INSERT' and (select count(*) from public.pattern_documents d where d.owner_id = new.owner_id)
    >= (select l.max_documents from private.pattern_limits() l) then
    raise exception 'too many documents' using errcode = '23514', constraint = 'pattern_documents_storage';
  end if;
  if private.pattern_storage_full(new.owner_id)
    and (tg_op = 'INSERT' or octet_length(new.document::text) > octet_length(old.document::text)) then
    raise exception 'pattern storage is full' using errcode = '23514', constraint = 'pattern_documents_storage';
  end if;
  return new;
end;
$$;
create trigger pattern_documents_guard before insert or update on public.pattern_documents
  for each row execute function private.guard_pattern_document();

/** Guards a version: a true copy of the working copy under its newest number, at most 50 manual and 21 auto ones. */
create function private.guard_pattern_document_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  parent record;
  same_kind int;
begin
  if auth.uid() is not null and not private.workshop_can(new.owner_id, 'patterns') then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtext('patterns:' || new.owner_id::text));
  select d.last_version_no, d.document into parent
  from public.pattern_documents d where d.id = new.document_id and d.owner_id = new.owner_id;
  -- The foreign key refuses a version without a document of the same workshop.
  if not found then
    return new;
  end if;
  if new.version_no <> parent.last_version_no or new.document is distinct from parent.document
    or (new.kind = 'start') <> (new.version_no = 1) then
    raise exception 'a version is a copy of the working copy'
      using errcode = '23514', constraint = 'pattern_document_versions_true_copy';
  end if;
  select count(*) into same_kind
  from public.pattern_document_versions v where v.document_id = new.document_id and v.kind = new.kind;
  -- 21, because a save adds the new auto version before it deletes the oldest.
  if same_kind >= (case new.kind when 'manual' then 50 when 'auto' then 21 else 1 end) then
    raise exception 'too many versions' using errcode = '23514', constraint = 'pattern_document_versions_limit';
  end if;
  -- The first version belongs to its document, which has just passed the check.
  if new.kind <> 'start' and private.pattern_storage_full(new.owner_id) then
    raise exception 'pattern storage is full' using errcode = '23514', constraint = 'pattern_documents_storage';
  end if;
  return new;
end;
$$;
create trigger pattern_document_versions_guard before insert on public.pattern_document_versions
  for each row execute function private.guard_pattern_document_version();

-- Triggers run without this privilege; nobody calls these functions directly.
revoke all on function private.pattern_limits(), private.pattern_storage_full(uuid), private.guard_pattern_document(),
  private.guard_pattern_document_version() from public, anon, authenticated;

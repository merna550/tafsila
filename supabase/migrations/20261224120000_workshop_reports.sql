-- Reports log (issue #449, SRS FR-WS-12, ADR-449): every issued report gets a number `YYYY/NNN` per workshop and Cairo year.
-- The log is immutable (users insert and read, nothing updates or deletes a row). The number is the year and a sequence taken
-- from a per-workshop-per-year counter that one atomic upsert advances in the same transaction that inserts the log row.

create table public.workshop_reports (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  year smallint not null check (year between 2000 and 2999),
  seq integer not null check (seq >= 1),
  kind text not null check (kind in ('client_statement', 'measurement_card', 'workshop_income')),
  -- Kept as a log when the client is deleted (set null); the API requires a client for the client kinds when issuing.
  client_id uuid,
  from_day date not null,
  to_day date not null,
  include jsonb not null,
  sent_via text check (sent_via in ('whatsapp', 'print')),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  unique (owner_id, year, seq),
  constraint workshop_reports_period check (from_day <= to_day and to_day - from_day <= 365),
  constraint workshop_reports_income_has_no_client check (kind <> 'workshop_income' or client_id is null),
  foreign key (client_id, owner_id) references public.clients (id, owner_id) on delete set null (client_id)
);
create index workshop_reports_owner_idx on public.workshop_reports (owner_id, created_at desc, id desc);

create table public.workshop_report_counters (
  owner_id uuid not null references public.profiles (id) on delete cascade,
  year smallint not null check (year between 2000 and 2999),
  last_no integer not null check (last_no >= 1),
  primary key (owner_id, year)
);

alter table public.workshop_reports enable row level security;
revoke all on public.workshop_reports from anon, authenticated;
grant select, insert on public.workshop_reports to authenticated;
create policy workshop_reports_select on public.workshop_reports for select to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('reports'))::uuid[])));
create policy workshop_reports_insert on public.workshop_reports for insert to authenticated
  with check (
    owner_id = any (((select private.workshop_owner_ids('reports'))::uuid[]))
    and created_by = (select auth.uid())
  );

alter table public.workshop_report_counters enable row level security;
revoke all on public.workshop_report_counters from anon, authenticated;
grant select, insert, update on public.workshop_report_counters to authenticated;
create policy workshop_report_counters_select on public.workshop_report_counters for select to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('reports'))::uuid[])));
create policy workshop_report_counters_insert on public.workshop_report_counters for insert to authenticated
  with check (owner_id = any (((select private.workshop_owner_ids('reports'))::uuid[])));
create policy workshop_report_counters_update on public.workshop_report_counters for update to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('reports'))::uuid[])))
  with check (owner_id = any (((select private.workshop_owner_ids('reports'))::uuid[])));

-- Workshop access helper (issue #424, ADR-410 point 4, FR-WS-28 preparation).
-- Every workshop table checks access through one function, so adding team members later (#442) changes one body.
-- Policies use `private.workshop_owner_ids(permission)` (one call per statement, index friendly); `private.workshop_can`
-- is its boolean form for services and later checks. Today the caller can act only for her own workshop.

create function private.workshop_owner_ids(p_permission text)
returns uuid[]
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is not null
      and p_permission = any (array[
        'clients.read', 'clients.write', 'orders', 'patterns', 'money',
        'reports', 'stock', 'requests', 'profile', 'team'
      ])
    then array[(select auth.uid())]
    else '{}'::uuid[]
  end;
$$;

create function private.workshop_can(p_owner_id uuid, p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(p_owner_id = any (private.workshop_owner_ids(p_permission)), false);
$$;

comment on function private.workshop_owner_ids(text) is
  'Workshops (owner ids) the caller may act for with the given permission; empty for an unknown permission or no caller. Policies use owner_id = any (((select private.workshop_owner_ids(...))::uuid[])).';
comment on function private.workshop_can(uuid, text) is
  'True when the caller may act for the workshop owner_id with the given permission (boolean form of workshop_owner_ids).';

-- Policies run as the caller, who must reach the schema and the two functions. Nothing else in `private` is opened.
grant usage on schema private to authenticated;
revoke all on function private.workshop_owner_ids(text) from public, anon;
revoke all on function private.workshop_can(uuid, text) from public, anon;
grant execute on function private.workshop_owner_ids(text) to authenticated, api_app, service_role;
grant execute on function private.workshop_can(uuid, text) to authenticated, api_app, service_role;

-- Privilege guard: older private functions kept the default PUBLIC execute; with usage now open, close them to users
-- and keep them callable by the API role and the service role only.
do $$
declare
  fn record;
begin
  for fn in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.proname not in ('workshop_owner_ids', 'workshop_can')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', fn.sig);
    execute format('grant execute on function %s to api_app, service_role', fn.sig);
  end loop;
end;
$$;

-- clients: read with clients.read, write with clients.write.
drop policy clients_owner on public.clients;
create policy clients_select on public.clients for select to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('clients.read'))::uuid[])));
create policy clients_insert on public.clients for insert to authenticated
  with check (owner_id = any (((select private.workshop_owner_ids('clients.write'))::uuid[])));
create policy clients_update on public.clients for update to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('clients.write'))::uuid[])))
  with check (owner_id = any (((select private.workshop_owner_ids('clients.write'))::uuid[])));
create policy clients_delete on public.clients for delete to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('clients.write'))::uuid[])));

-- measurement_sets: same permissions as clients.
drop policy measurement_sets_owner on public.measurement_sets;
create policy measurement_sets_select on public.measurement_sets for select to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('clients.read'))::uuid[])));
create policy measurement_sets_insert on public.measurement_sets for insert to authenticated
  with check (owner_id = any (((select private.workshop_owner_ids('clients.write'))::uuid[])));
create policy measurement_sets_update on public.measurement_sets for update to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('clients.write'))::uuid[])))
  with check (owner_id = any (((select private.workshop_owner_ids('clients.write'))::uuid[])));
create policy measurement_sets_delete on public.measurement_sets for delete to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('clients.write'))::uuid[])));

-- orders: one permission for every command.
drop policy orders_owner on public.orders;
create policy orders_select on public.orders for select to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('orders'))::uuid[])));
create policy orders_insert on public.orders for insert to authenticated
  with check (owner_id = any (((select private.workshop_owner_ids('orders'))::uuid[])));
create policy orders_update on public.orders for update to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('orders'))::uuid[])))
  with check (owner_id = any (((select private.workshop_owner_ids('orders'))::uuid[])));
create policy orders_delete on public.orders for delete to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('orders'))::uuid[])));

-- Issue #428: workshop size charts (FR-WS-14). A workshop keeps private charts next to the read-only standard chart.
-- `size_order` is the order a person reads the sizes in (jsonb keys come back sorted by length and bytes, so it cannot be
-- derived); `edited` lists the cells changed by hand, which auto-grading never overwrites.
alter table public.size_charts
  add column labelling text not null default 'letters' check (labelling in ('letters', 'numbers', 'ages')),
  add column size_order text[],
  add column base_size text,
  add column edited jsonb not null default '{}' check (jsonb_typeof(edited) = 'object');

-- Same order as sortSizes in packages/utils: known letters first, then the rest by name.
update public.size_charts set size_order = (
  select array_agg(k order by array_position(array['XXS','XS','S','M','L','XL','XXL','3XL','4XL','5XL'], upper(k)) nulls last, k)
  from jsonb_object_keys(sizes) k
);
update public.size_charts set base_size = case when 'M' = any (size_order) then 'M' else size_order[1] end;

alter table public.size_charts
  alter column size_order set not null,
  alter column base_size set not null,
  add constraint size_charts_order_size check (cardinality(size_order) between 1 and 30),
  add constraint size_charts_base_in_order check (base_size = any (size_order)),
  add constraint size_charts_name_length check (char_length(name) between 1 and 120),
  add constraint size_charts_default_is_system check (not is_default or owner_id is null);

-- Reads: everyone sees the system charts; a workshop also sees its own (team members with clients.read).
-- Writes: only the workshop's own charts, with clients.write. size_charts_admin_write is unchanged.
drop policy size_charts_read on public.size_charts;
drop policy size_charts_own_write on public.size_charts;

create policy size_charts_read_system on public.size_charts
  for select to anon, authenticated using (owner_id is null);
create policy size_charts_select_own on public.size_charts
  for select to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('clients.read'))::uuid[])));
create policy size_charts_insert_own on public.size_charts
  for insert to authenticated
  with check (owner_id = any (((select private.workshop_owner_ids('clients.write'))::uuid[])));
create policy size_charts_update_own on public.size_charts
  for update to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('clients.write'))::uuid[])))
  with check (owner_id = any (((select private.workshop_owner_ids('clients.write'))::uuid[])));
create policy size_charts_delete_own on public.size_charts
  for delete to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('clients.write'))::uuid[])));

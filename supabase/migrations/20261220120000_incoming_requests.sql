-- Incoming requests (issue #441, SRS FR-WS-18, ADR-441): what a client without an account sends through a workshop's
-- public request link. The first table the public can write to, so it is closed in three ways: no grant to `anon`, writes
-- only through a private security definer function that the API role (and the service role) can call, and a daily cap
-- per workshop counted here, in the database, under a lock on the profile row.

create table public.incoming_requests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  client_name text not null check (char_length(client_name) between 1 and 80),
  client_phone text not null check (client_phone ~ '^\+[0-9]{8,15}$'),
  piece text not null check (char_length(piece) between 1 and 120),
  note text check (char_length(note) <= 500),
  needed_by date,
  -- Optional bust, waist, hips and length in cm (the API checks the bounds; the database keeps it an object).
  measurements jsonb check (measurements is null or jsonb_typeof(measurements) = 'object'),
  -- Object paths in the private bucket `request-photos`: <owner id>/<request id>/<n>.<ext>.
  photo_paths text[] not null default '{}' check (cardinality(photo_paths) <= 3),
  status text not null default 'new' check (status in ('new', 'accepted', 'declined')),
  order_id uuid references public.orders (id) on delete set null,
  created_at timestamptz not null default now(),
  -- A request nobody accepted is deleted after 30 days with its photos (ADR-410 point 7).
  expires_at timestamptz not null default now() + interval '30 days'
);

create index incoming_requests_owner_created_idx on public.incoming_requests (owner_id, created_at desc);
create index incoming_requests_expires_idx on public.incoming_requests (expires_at) where status <> 'accepted';

-- ------------------------------------------------------------ access
-- Owners read their requests and move them on (status, order); nobody else, and `anon` has no grant at all. Inserts and
-- deletes happen only inside the private functions below.
alter table public.incoming_requests enable row level security;
revoke all on public.incoming_requests from anon, authenticated;
grant select on public.incoming_requests to authenticated;
grant update (status, order_id) on public.incoming_requests to authenticated;

create policy incoming_requests_select on public.incoming_requests for select to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('requests'))::uuid[])));
create policy incoming_requests_update on public.incoming_requests for update to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('requests'))::uuid[])))
  with check (owner_id = any (((select private.workshop_owner_ids('requests'))::uuid[])));

-- ------------------------------------------------------------ private bucket
-- Hosted environments need the row (supabase/config.toml only creates it locally). No policy on storage.objects: the
-- public never uploads with a token of its own, only with signed upload URLs the API mints for the paths below.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('request-photos', 'request-photos', false, 10485760, '{image/jpeg,image/png,image/webp}')
on conflict (id) do nothing;

-- ------------------------------------------------------------ create (public write path)
/**
 * Stores one request for the workshop whose link name is p_slug and builds the photo paths from the extensions the API
 * accepted. Returns no row when the slug is unknown or its request link is off (the API answers both with the same 404).
 * Raises REQUESTS_LIMIT_REACHED when the workshop already got 20 requests in the last 24 hours; the profile row is locked
 * first, so two requests at once cannot both pass the cap.
 */
create function private.create_incoming_request(
  p_slug text, p_id uuid, p_name text, p_phone text, p_piece text, p_note text, p_needed_by date,
  p_measurements jsonb, p_photo_exts text[]
)
returns table (id uuid, owner_id uuid, photo_paths text[])
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
  v_paths text[];
begin
  select w.owner_id into v_owner
  from public.workshop_profiles w
  where w.slug = p_slug and w.request_link_enabled
  for update;
  if v_owner is null then
    return;
  end if;
  if (select count(*) from public.incoming_requests r
      where r.owner_id = v_owner and r.created_at > now() - interval '24 hours') >= 20 then
    raise exception 'REQUESTS_LIMIT_REACHED' using errcode = 'P0001';
  end if;
  if coalesce(cardinality(p_photo_exts), 0) > 3
    or exists (select 1 from unnest(coalesce(p_photo_exts, '{}')) e where e not in ('jpg', 'png', 'webp')) then
    raise exception 'REQUEST_PHOTOS_INVALID' using errcode = 'P0001';
  end if;
  v_paths := coalesce(
    (select array_agg(v_owner::text || '/' || p_id::text || '/' || n || '.' || e order by n)
     from unnest(coalesce(p_photo_exts, '{}')) with ordinality as t(e, n)),
    '{}');
  insert into public.incoming_requests (id, owner_id, client_name, client_phone, piece, note, needed_by, measurements, photo_paths)
  values (p_id, v_owner, p_name, p_phone, p_piece, p_note, p_needed_by, p_measurements, v_paths);
  return query select p_id, v_owner, v_paths;
end;
$$;

-- ------------------------------------------------------------ expiry (cleanup job)
/** Requests nobody accepted whose time is up: the job removes their photo folders, then the rows. */
create function private.expired_incoming_requests(p_now timestamptz, p_limit integer)
returns table (id uuid, owner_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.owner_id from public.incoming_requests r
  where r.status <> 'accepted' and r.expires_at < p_now
  order by r.expires_at
  limit least(greatest(p_limit, 1), 500);
$$;

/** Deletes the given requests (only ones that are still unaccepted) and returns how many went. */
create function private.delete_incoming_requests(p_ids uuid[])
returns integer
language sql
security definer
set search_path = ''
as $$
  with gone as (
    delete from public.incoming_requests r where r.id = any (p_ids) and r.status <> 'accepted' returning 1
  )
  select count(*)::integer from gone;
$$;

-- Private functions stay closed to users and anon (only the API's own role and the service role call them).
revoke all on function private.create_incoming_request(text, uuid, text, text, text, text, date, jsonb, text[]) from public, anon, authenticated;
revoke all on function private.expired_incoming_requests(timestamptz, integer) from public, anon, authenticated;
revoke all on function private.delete_incoming_requests(uuid[]) from public, anon, authenticated;
grant execute on function private.create_incoming_request(text, uuid, text, text, text, text, date, jsonb, text[]),
  private.expired_incoming_requests(timestamptz, integer), private.delete_incoming_requests(uuid[])
  to api_app, service_role;

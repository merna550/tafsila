-- Workshop profile and settings (issue #431, SRS FR-WS-16, FR-WS-18, ADR-431): one row per workshop owner with the name,
-- contact, bio, price range and lead time, the settings other features read (hourly rate, overhead, request link switch)
-- and a unique slug for the public link. Stats are computed from orders, order history and clients, never stored.

create table public.workshop_profiles (
  owner_id uuid primary key references public.profiles (id) on delete cascade,
  -- The reserved words match RESERVED_WORKSHOP_SLUGS in packages/schemas (the API checks them first, with a clear error).
  slug text not null unique check (
    slug ~ '^[a-z0-9-]{3,30}$'
    and slug not in ('admin', 'api', 'app', 'login', 'signup', 'settings', 'workshop', 'requests', 'orders', 'clients', 'www')
  ),
  -- Set once the request link has been on: a shared link must never go dead (ADR-431 point 1).
  slug_locked boolean not null default false,
  display_name text not null check (char_length(display_name) between 1 and 80),
  phone text check (char_length(phone) between 7 and 20),
  area text check (char_length(area) between 1 and 80),
  address text check (char_length(address) between 1 and 200),
  bio text check (char_length(bio) <= 600),
  specialties text[] not null default '{}' check (cardinality(specialties) <= 8),
  price_min_piastres integer check (price_min_piastres between 0 and 1000000000),
  price_max_piastres integer check (price_max_piastres between 0 and 1000000000),
  lead_days_min integer check (lead_days_min between 0 and 365),
  lead_days_max integer check (lead_days_max between 0 and 365),
  years_experience integer check (years_experience between 0 and 80),
  accepts_bulk boolean not null default false,
  request_link_enabled boolean not null default false,
  hourly_rate_piastres integer check (hourly_rate_piastres between 0 and 1000000),
  overhead_percent integer not null default 0 check (overhead_percent between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workshop_profiles_price_range check (price_min_piastres is null or price_max_piastres is null or price_min_piastres <= price_max_piastres),
  constraint workshop_profiles_lead_range check (lead_days_min is null or lead_days_max is null or lead_days_min <= lead_days_max)
);

-- ------------------------------------------------------------ access
-- Read, create and change with the `profile` permission; nobody deletes (the row goes with the account).
alter table public.workshop_profiles enable row level security;
revoke all on public.workshop_profiles from anon, authenticated;
grant select, insert, update on public.workshop_profiles to authenticated;

create policy workshop_profiles_select on public.workshop_profiles for select to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('profile'))::uuid[])));
create policy workshop_profiles_insert on public.workshop_profiles for insert to authenticated
  with check (owner_id = any (((select private.workshop_owner_ids('profile'))::uuid[])));
create policy workshop_profiles_update on public.workshop_profiles for update to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('profile'))::uuid[])))
  with check (owner_id = any (((select private.workshop_owner_ids('profile'))::uuid[])));

-- ------------------------------------------------------------ slug lock
/** Locks the slug once the request link has been on, refuses a slug change after that and stamps `updated_at`. */
create function private.guard_workshop_slug()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and old.slug_locked and new.slug is distinct from old.slug then
    raise exception 'WORKSHOP_SLUG_LOCKED' using errcode = '42501';
  end if;
  new.slug_locked := (tg_op = 'UPDATE' and old.slug_locked) or new.request_link_enabled;
  new.updated_at := now();
  return new;
end;
$$;

create trigger workshop_profiles_guard_slug before insert or update on public.workshop_profiles
  for each row execute function private.guard_workshop_slug();

-- ------------------------------------------------------------ stats (computed, never stored)
/**
 * Stats of one workshop: orders now at `delivered`, the share of those delivered on or before the due date (by the
 * Cairo day of their last move to delivered; orders without a due date are left out; null when none count) and the
 * number of clients.
 */
create function private.workshop_stats(p_owner_id uuid)
returns table (delivered_pieces integer, on_time_percent integer, clients_count integer)
language sql
stable
security definer
set search_path = ''
as $$
  with delivered as (
    select o.due_date,
      (select (e.at at time zone 'Africa/Cairo')::date
       from public.order_events e
       where e.order_id = o.id and e.to_stage = 'delivered' and e.kind in ('created', 'stage')
       order by e.at desc limit 1) as delivered_on
    from public.orders o
    where o.owner_id = p_owner_id and o.stage = 'delivered'
  ), dated as (
    select due_date, delivered_on from delivered where due_date is not null and delivered_on is not null
  )
  select
    (select count(*)::integer from delivered),
    (select case when count(*) = 0 then null
       else round(100.0 * count(*) filter (where d.delivered_on <= d.due_date) / count(*))::integer end
     from dated d),
    (select count(*)::integer from public.clients c where c.owner_id = p_owner_id);
$$;

-- ------------------------------------------------------------ public read (no account)
/**
 * The public card of a workshop whose request link is on: public fields and stats only. The API calls it as `api_app`;
 * there is no anonymous table access, and phone, address and the pricing settings are never returned.
 */
create function private.public_workshop(p_slug text)
returns table (
  slug text, display_name text, area text, bio text, specialties text[],
  price_min_piastres integer, price_max_piastres integer, lead_days_min integer, lead_days_max integer,
  years_experience integer, accepts_bulk boolean,
  delivered_pieces integer, on_time_percent integer, clients_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select w.slug, w.display_name, w.area, w.bio, w.specialties,
    w.price_min_piastres, w.price_max_piastres, w.lead_days_min, w.lead_days_max,
    w.years_experience, w.accepts_bulk,
    s.delivered_pieces, s.on_time_percent, s.clients_count
  from public.workshop_profiles w
  cross join lateral private.workshop_stats(w.owner_id) s
  where w.slug = p_slug and w.request_link_enabled;
$$;

-- Private functions stay closed to users and anon (only the API's own role and the service role call them).
revoke all on function private.guard_workshop_slug() from public, anon, authenticated;
revoke all on function private.workshop_stats(uuid) from public, anon, authenticated;
revoke all on function private.public_workshop(text) from public, anon, authenticated;
grant execute on function private.guard_workshop_slug(), private.workshop_stats(uuid), private.public_workshop(text)
  to api_app, service_role;

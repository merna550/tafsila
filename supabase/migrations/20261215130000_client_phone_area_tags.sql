-- #425: a client's phone (E.164), area and tags for the workshop clients list.
-- The per-tag 1-30 rule is enforced by Zod; the database keeps the count, no empty tag and a total length bound.
alter table public.clients
  add column phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  add column area text check (char_length(area) between 1 and 60),
  add column tags text[] not null default '{}'
    check (cardinality(tags) <= 5 and not ('' = any (tags)) and char_length(array_to_string(tags, '')) <= 150);

-- One phone per workshop owner; the same number may exist in two workshops.
create unique index clients_owner_phone_key on public.clients (owner_id, phone) where phone is not null;

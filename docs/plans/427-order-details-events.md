# Plan #427 · Order details and stage history: number, garment, appointment, linked pattern (API)

Plan comment: [issue #427](https://github.com/merna550/tafsila/issues/427#issuecomment-7735128976) (same text as below).

## Approach

One migration widens `orders` and adds the append-only `order_events`. The database does the two things that must never be skipped: a `before insert` trigger gives each order the next number of its workshop from a private counter (row lock, so parallel creates never collide and a deleted number is never reused), and an `after insert or update of stage` trigger writes the `created` and `stage` events with `auth.uid()` as actor. Users get **no insert, update or delete grant** on `order_events`: the history cannot be forged or edited through PostgREST, and later kinds (payment, approval, fitting, message) are written by their own issues' definer functions or by an insert policy they add. The API only reads events. The service checks the linked design, version and measurement set before writing; composite same-owner foreign keys back it up in the database.

## Data / migration

`supabase/migrations/20261216120000_order_details_events.sql` (after #425's file):

```sql
-- Composite keys the new foreign keys need (designs and clients already have one).
alter table public.orders add constraint orders_id_owner_key unique (id, owner_id);
alter table public.measurement_sets add constraint measurement_sets_id_owner_key unique (id, owner_id);
alter table public.pattern_versions add constraint pattern_versions_id_owner_key unique (id, owner_id);

alter table public.orders
  add column number integer,
  add column garment_type text check (char_length(garment_type) between 1 and 60),
  add column fabric_note text check (char_length(fabric_note) between 1 and 200),
  add column lining_note text check (char_length(lining_note) between 1 and 200),
  add column next_appointment_at timestamptz,
  add column next_appointment_kind text check (next_appointment_kind in ('measuring', 'fitting', 'delivery')),
  add column design_id uuid,
  add column pattern_version_id uuid,
  add column measurement_set_id uuid,
  add constraint orders_appointment_pair check ((next_appointment_at is null) = (next_appointment_kind is null)),
  -- PG 15+ column list: only the link is cleared, owner_id stays (a plain SET NULL would null owner_id and fail).
  add constraint orders_design_fk foreign key (design_id, owner_id)
    references public.designs (id, owner_id) on delete set null (design_id),
  add constraint orders_pattern_version_fk foreign key (pattern_version_id, owner_id)
    references public.pattern_versions (id, owner_id) on delete set null (pattern_version_id),
  add constraint orders_measurement_set_fk foreign key (measurement_set_id, owner_id)
    references public.measurement_sets (id, owner_id) on delete set null (measurement_set_id);
```

Then, in the same file:

- `private.order_counters (owner_id uuid primary key references profiles on delete cascade, last_number integer not null)`; no grants to `anon`/`authenticated`.
- Backfill: `number = 1000 + row_number() over (partition by owner_id order by created_at, id)`; counters seeded with each owner's max; then `alter column number set not null`, `unique (owner_id, number)`.
- `private.assign_order_number()` (`security definer`, `set search_path = ''`, `before insert`): `insert into private.order_counters values (new.owner_id, 1001) on conflict (owner_id) do update set last_number = order_counters.last_number + 1 returning last_number into new.number`. A client-sent number is always overwritten.
- `private.keep_order_number()` (`before update`): `new.number := old.number`.
- `public.order_events`: `id uuid pk`, `order_id uuid not null`, `owner_id uuid not null`, `kind text not null check (kind in ('created','stage','payment','payment_void','approval_sent','approval_opened','approval_note','approval_approved','fitting','message'))`, `from_stage`/`to_stage` (same stage check, nullable; `kind = 'stage'` requires both), `actor_id uuid references profiles on delete set null`, `data jsonb not null default '{}' check (jsonb_typeof(data) = 'object')`, `at timestamptz not null default now()`; `foreign key (order_id, owner_id) references orders (id, owner_id) on delete cascade`; index `(order_id, at)`.
- RLS on `order_events`: `revoke all from anon, authenticated; grant select to authenticated;` one select policy `owner_id = any (((select private.workshop_owner_ids('orders'))::uuid[]))`.
- `private.log_order_event()` (`security definer`, `after insert or update of stage on orders`): insert `created` (to_stage = new.stage) or, when `old.stage is distinct from new.stage`, `stage` (from/to); `actor_id = auth.uid()` (null for seed/service role).
- Backfill one `created` event per existing order (`at = created_at`, actor null). No invented stage history.
- Indexes: `orders (owner_id, next_appointment_at) where next_appointment_at is not null`.
- `revoke all on function` for the three new private functions from `public, anon, authenticated` (the #424 guard was a one-time loop).

## API contract

`packages/schemas/src/order.ts`:

- `orderSchema` adds `number` (int ≥ 1001), `garmentType`, `fabricNote`, `liningNote` (string | null), `nextAppointment: { at: datetime, kind: "measuring" | "fitting" | "delivery" } | null`, `designId`, `patternVersionId`, `measurementSetId` (uuid | null), `deliveredAt` (datetime | null: time of the last `stage` event to `delivered`, only while the stage is `delivered`).
- `createOrderInputSchema` adds the same fields optional; `updateOrderInputSchema` adds them nullable (null clears) and keeps the "at least one field" refine. `nextAppointment.at` is `z.iso.datetime({ offset: true })`.
- `listOrdersQuerySchema` adds `q` (trimmed 1-80: title or client name `ilike`, or the number when `q` is digits, Arabic digits and a leading `#` accepted) and `appointmentOn` (`YYYY-MM-DD`, a Cairo day). With `appointmentOn` the list is sorted by appointment time ascending; otherwise newest first as today. `limit`/`offset` **already exist** (`pageQuerySchema`): nothing to add.
- New `orderEventSchema` `{ id, kind, fromStage, toStage, actorId, data, at }` and `orderEventListSchema` `{ items }`.
- New route `GET /api/orders/{id}/events`: oldest first, all events (an order has tens, not thousands); 404 for a missing or foreign order.
- Link rules in the service (`services/orders.ts`): `patternVersionId` given → read it (404 `NotFoundError("pattern version")` when not visible); `designId` is taken from the version, and a different `designId` in the same body is 400 `VALIDATION_FAILED` (field `designId`). `designId` alone → design must be visible (404). `measurementSetId` → set must be visible (404) and belong to the order's client or to no client, else 400 `VALIDATION_FAILED` (field `measurementSetId`). No new error codes.

## Files

Change:

- `packages/schemas/src/order.ts` (+ `order.test.ts`).
- `packages/api/src/services/orders.ts`: `OrderDeps` gains `designs`, `patternVersions`, `measurementSets`; new `resolveOrderLinks` helper used by create and update; new `listOrderEvents`.
- `packages/api/src/ports/order-repository.ts`: `listEvents(ctx, orderId)`; JSDoc of `list` (`q`, `appointmentOn`).
- `packages/api/src/adapters/supabase/schema.ts` (new columns, `orderEvents` table), `order-repository.ts` (write new fields, `deliveredAt` sub-select, `q`/`appointmentOn` where clauses with `escapeLike`, `listEvents`), `database.types.ts` (`pnpm db:types`).
- `packages/api/src/adapters/memory/memory-store.ts` (`OrderRow` fields, `orderEvents`, per-owner counter) and `memory/order-repository.ts` (numbering, events on create and stage change, filters) so the memory app behaves like the database.
- `packages/api/src/routes/orders.ts`: events route; list summary text.
- `packages/api/openapi.json` (`pnpm api:openapi`), `postman/journey.json` (create with garment and appointment, list `q` by number, `appointmentOn`, stage change then events), `postman/err-cases.json` (foreign measurement set 404, mismatched design 400), collection via `pnpm api:postman`.
- `supabase/seed.sql`: numbers come from the trigger; add garment, fabric note and an appointment today+1 to two pro orders; link one order to the seeded design `…f2` version and its set; `docs/backend/seed-data.md`.
- `apps/web/src/features/orders/**` fixtures and `apps/web/src/app/[locale]/dev/workshop/orders/page.tsx` (compile only: the wider `Order` type; screens are #433).
- `docs/SRS.md` FR-WS-05/06 (API names), §7 tables, §8 routes; `docs/backend/README.md` orders line; `docs/test-cases/api/417-order.md` (append cases, see below).

Create:

- `packages/api/src/routes/orders-details.test.ts` (route tests below; `orders.test.ts` is already long).
- `supabase/tests/database/order-details.test.sql`.
- `docs/backend/tutorials/workshop-orders.md` — numbers, appointments, linking a pattern, reading the history, with curl and the seeded pro user. Checked `workshop-clients.md`: it is about clients; orders get their own page and a link from it.
- `docs/decisions/427-order-details.md` (by the build).

## Reuse

- Same-owner composite key pattern: `orders → clients` (ADR-417); RLS form: `private.workshop_owner_ids('orders')` (#424).
- Visibility checks: existing `DesignRepository.get`, `PatternVersionRepository.get`, `MeasurementSetRepository.get` (no new lookup methods).
- `escapeLike` (`adapters/supabase/escape-like.ts`), `toAsciiDigits` (`packages/utils/src/phone.ts`), `pageOf`/`pageQuerySchema`, `orderStageSchema`.
- Cairo day bounds: `timeZone: "Africa/Cairo"` as in `domain/design-title.ts`; done in SQL with `(day::timestamp at time zone 'Africa/Cairo')`, in memory with `Intl` (same helper in `memory/order-repository.ts`).
- A counter table instead of `max(number) + 1`: max reuses the number of a deleted last order and races under parallel inserts; a sequence per workshop is not possible.

## Test plan

Schemas: `nextAppointment` without offset refused; `kind: "party"` refused; `garmentType` 61 chars refused; update `{ measurementSetId: null }` accepted; `q: ""` refused.

Route tests (memory app):

- Create two orders → numbers 1001, 1002; second user's first order → 1001; delete 1002 and create → 1003.
- Create with garment, notes, appointment `{ at: "2026-12-20T09:00:00+02:00", kind: "fitting" }` → echoed; PATCH `nextAppointment: null` clears both.
- Stage `sewing` then `delivered` → events `created`, `stage(waiting_deposit→sewing)`, `stage(sewing→delivered)` oldest first, `actorId` = caller; `deliveredAt` set; back to `ready` → `deliveredAt` null; same stage twice → no extra event.
- `q=1002`, `q=#١٠٠٢`, `q=منى` (client name), `q=فستان` (title); `appointmentOn=2026-12-20` returns the 09:00+02:00 order and not one at 23:30 on the 19th Cairo time, sorted by time.
- Links: own version → `designId` filled from it; version + other `designId` → 400; second user's set or version → 404; a set of her other client → 400.
- Permission: user B → events 404, PATCH links 404; no token → 401.

Drizzle DB test (`adapters/supabase/repositories.db.test.ts`, CI `db-reset`): 10 parallel `create` calls → 10 distinct consecutive numbers; deleting the linked design keeps the order with `designId`/`patternVersionId` null and `owner_id` intact; events written in the same transaction (a failing update writes none).

pgTAP (`order-details.test.sql`): numbering per owner from 1001; number not reused after delete; `update orders set number = 1` keeps the old number; as A, cannot link B's set (FK error); appointment pair check; `authenticated` has no insert/update/delete on `order_events` (`throws_ok … 42501`); B sees none of A's events; a stage update writes exactly one event with `actor_id` = A; order delete removes its events; `anon` has no access to either table; the three private functions are not executable by `authenticated`.

Permission matrix:

| Caller     | POST/PATCH with links | GET list (`q`, `appointmentOn`) | GET events | direct `order_events` write |
| ---------- | --------------------- | ------------------------------- | ---------- | --------------------------- |
| owner      | 201/200               | own rows                        | 200        | refused (no grant)          |
| other user | 404                   | never returns them              | 404        | refused                     |
| no token   | 401                   | 401                             | 401        | refused                     |

Manual test cases (append to `docs/test-cases/api/417-order.md`): TC-API-427-01 new order gets the next number; -02 two Postman runners create at once → different numbers; -03 stage change then events list; -04 `?appointmentOn=` tomorrow shows the seeded fitting; -05 link a version, delete the design, order still there with links cleared; -06 hobby token reads a pro order's events → 404.

## Risks

- **Number gaps or duplicates under load:** the counter row lock serialises creates per workshop only; the parallel DB test guards it. Gaps after a delete are intended (never reused).
- **Composite `SET NULL` nulling `owner_id`:** avoided with the PG 15+ column list (`supabase/config.toml` is PG 17); pgTAP checks it.
- **Forged history through PostgREST:** no write grant on `order_events`; only definer triggers write.
- **List slower with `q`:** one query per page as today; `orders_owner_stage_idx` plus the new appointment index; `ilike` on a workshop's own rows only.
- **Web compile break from the wider `Order`:** fixtures listed above change in the same PR.
- **Parallel build with #428** (both add a migration, neither touches the other's tables): timestamps differ.

## Size and labels

Size **M**, `build:sonnet` right (the SQL is spelled out above). `needs-interactive`: no. No `needs:decision`.

## Decisions (the build writes them)

`docs/decisions/427-order-details.md`: numbers from a private per-workshop counter in a `before insert` trigger, never reused, read-only after insert; existing orders numbered by `created_at`; `created` and `stage` events written by a definer trigger (not by API code) so every stage change is logged, including direct PostgREST updates; users cannot write `order_events` at all in this issue; actor is `auth.uid()` (null for seed and service role); `deliveredAt` derived, not stored; the design link is taken from the version when both are sent; composite links use `ON DELETE SET NULL (column)`; `appointmentOn` is a Cairo day and sorts by time; no new error codes.

## Deviations

- `pattern_versions_id_owner_key` already exists (migration `20261028120000_fabrics.sql`), so the migration does not add it again.
- The seed design `…d1` and its set belong to the trial user, not the pro user, so the order linked to the seed dress is a new trial order `…c7`; the two appointments go on pro orders.
- `ORDER_EVENT_KINDS`, `FIRST_ORDER_NUMBER`, `cairoDay` (shared with the design title) and `orderNumberOf` are shared helpers instead of repeated literals.
- The Drizzle `order_events` table lives in its own file (`order-events-schema.ts`) because `schema.ts` hit the 300-line limit.
- The web fixtures share `ORDER_DETAIL_DEFAULTS` (`features/orders/model/order-defaults.ts`) instead of repeating the new fields three times.

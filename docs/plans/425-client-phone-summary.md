# Plan #425 · Client phone, area and tags, with a list summary and filters (API)

Plan comment: [issue #425](https://github.com/merna550/tafsila/issues/425#issuecomment-7732178283) (same text as below).

## Approach

A migration adds `phone`, `area` and `tags` to `clients`. The service normalises the phone with one shared helper (the same pattern as `services/phone-shared.ts`) before the repository stores it. The list query keeps its "one query per page" shape: the order numbers are extra correlated sub-selects next to the existing measurement-set ones, and the three filters are `where` clauses on the same sub-selects. Nothing else changes in the clients routes.

## Data / migration

`supabase/migrations/20261215130000_client_phone_area_tags.sql` (after #424's file; it does not touch policies):

```sql
alter table public.clients
  add column phone text check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  add column area text check (char_length(area) between 1 and 60),
  add column tags text[] not null default '{}'
    check (cardinality(tags) <= 5 and not ('' = any (tags)) and char_length(array_to_string(tags, '')) <= 150);
create unique index clients_owner_phone_key on public.clients (owner_id, phone) where phone is not null;
```

The per-tag 1-30 rule is enforced by Zod; the database keeps the count, no empty tag and a total length bound (a CHECK cannot loop without a helper function that `authenticated` would need to execute). Existing rows: phone and area null, tags empty. Grants are table-level already (no column grants on `clients`).

## API contract

Schemas (`packages/schemas/src/clients.ts`):

- `clientSchema` adds `phone: string | null` (E.164), `area: string | null`, `tags: string[]`.
- `clientSummarySchema` adds `ordersCount` (int ≥ 0), `lastOrder: { id, title, stage } | null` (newest by `created_at`, `orderStageSchema` from `order.ts`), `balancePiastres` (int ≥ 0: Σ(price − paid) over all her orders). **No `lastMeasuredAt`:** the summary already has `lastMeasurementAt` (newest set date), which is exactly that.
- `createClientInputSchema` adds optional `phone` (raw text, trimmed, 1-40, like `phoneInputSchema` in `phone.ts`: export and reuse it), `area` (trim, 1-60), `tags` (array of trimmed 1-30 strings, max 5, duplicates removed by a transform).
- `updateClientInputSchema`: same fields, `phone`/`area` nullable (null clears), `tags` (`[]` clears); the "at least one field" refine lists all five.
- `listClientsQuerySchema` adds `filter: "open" | "owes" | "old_measurements"` (optional); `q` description becomes "Name or phone search".
- `MEASUREMENTS_STALE_DAYS = 180` exported from `clients.ts` (used by both adapters and by the web later).

Behaviour:

- `q`: name `ilike` **or** phone match. Phone match only when `q` has ≥ 4 digits after `toAsciiDigits` and separators are removed; one leading `0` is dropped so `0101234` finds `+201012345678` (`phone like '%101234%'`, escaped with `escapeLike`).
- `filter=open`: has an order with `stage <> 'delivered'`. `owes`: balance > 0. `old_measurements`: no set, or newest set older than 180 days (database `now()`; memory adapter `options.now`).
- Errors (catalogue `domain/errors.ts` + `docs/errors.md`):
  - `CLIENT_PHONE_INVALID` 422 — ar: «رقم الهاتف غير صحيح. اكتبي رقم محمول مصري مثل 010 1234 5678 أو رقمًا دوليًا يبدأ بـ +» / en: "Enter an Egyptian mobile such as 010 1234 5678, or an international number starting with +".
  - `CLIENT_PHONE_TAKEN` 409 — ar: «يوجد عميلة أخرى بنفس رقم الهاتف» / en: "Another client already has this phone number". Mapped from SQL state `23505` on `clients_owner_phone_key` in the Drizzle adapter; checked the same way in the memory adapter.
- Another user's client stays 404 (RLS); the same phone may exist in two workshops.

## Files

Change:

- `packages/utils/src/phone.ts` (+ `phone.test.ts`): add `normalizeClientPhone(input): string | null` — `normalizeEgyptianMobile(input)` first; otherwise, after `toAsciiDigits` and removing `IGNORED_CHARS`, `+` or `00` followed by 8-15 digits (not starting with 0) becomes `+<digits>`; anything else (an Egyptian landline, local digits without a country code) is null. Also export `E164_PHONE = /^\+[1-9]\d{7,14}$/` and `isE164Phone(text)` (same pattern as the DB check; #426's links use it). #426 needs the same two exports: whichever of #425/#426 builds first adds them, the other reuses them (no hard dependency).
- `packages/schemas/src/clients.ts` (+ `clients.test.ts`), `packages/schemas/src/phone.ts` (export `phoneInputSchema`).
- `packages/api/src/services/create-client.ts`, `update-client.ts`: call a new `normalizeClientFields(input)` that returns the input with the phone normalised or throws `CLIENT_PHONE_INVALID`.
- `packages/api/src/ports/client-repository.ts`: JSDoc of `create`/`update`/`list` (phone already normalised; filter); input types stay the schema types with `phone` documented as E.164 after the service.
- `packages/api/src/adapters/supabase/schema.ts` (3 columns), `client-repository.ts` (new summary sub-selects over `orders`, filter `where`, phone search, `23505` mapping, write the new fields), `database.types.ts` (`pnpm db:types`).
- `packages/api/src/adapters/memory/memory-store.ts` (`ClientRow` fields) and `memory/client-repository.ts` (summary from `store.orders`, filters, phone search, uniqueness).
- `packages/api/src/domain/errors.ts`, `docs/errors.md`.
- `packages/api/src/routes/clients.ts`: list summary text; add `CLIENT_PHONE_INVALID` and `CLIENT_PHONE_TAKEN` to the `errorResponses` of POST and PATCH.
- `packages/api/openapi.json` (`pnpm api:openapi`), `postman/journey.json` (create with phone, search by phone digits, filter `owes`), `postman/err-cases.json` (invalid phone 422, duplicate phone 409), collection via `pnpm api:postman`.
- `supabase/seed.sql`: phones, areas and tags for the pro user's five clients (test numbers `+2010000000xx` only), one client with a set dated 200 days ago (`old_measurements`), the existing orders give `open` and `owes`; `docs/backend/seed-data.md` row.
- `apps/web/src/features/clients/model/client-view.test.ts` and any other fixture that builds a `Client` (compile only; screens are #437).
- `packages/api/src/adapters/supabase/admin-repository.ts` / `memory/admin-repository.ts`: only if they build `ClientSummary` (they use `measurementSetCount`; check at build time and keep them compiling).
- `docs/SRS.md` FR-WS-01/02 (filters and summary field names), FR-MEAS-04 (summary now includes orders), `docs/backend/README.md` clients line.

Create:

- `packages/api/src/services/client-fields.ts` — `normalizeClientFields` (one place for create and update). Checked `services/phone-shared.ts`: it normalises for OTP and throws `PHONE_INVALID` (400, Egyptian only), which is the wrong code and rule for client numbers.
- `docs/backend/tutorials/workshop-clients.md` — find a client by phone, the three filters, the summary fields, with curl and the seeded pro user.
- `docs/test-cases/api/425-client-phone-summary.md`.
- `docs/decisions/425-client-phone.md` (by the build).

## Reuse

- Normalising: extends `normalizeEgyptianMobile`, `toAsciiDigits` and `IGNORED_CHARS` in `packages/utils/src/phone.ts` (no second regex for Egyptian mobiles).
- Phone input field: `phoneInputSchema` from `packages/schemas/src/phone.ts`.
- Paging and page shape: `pageQuerySchema`, `pageOf` (`pagination.ts`). Stage enum: `orderStageSchema` (`order.ts`).
- Like escaping: `adapters/supabase/escape-like.ts`; SQL state: `sql-state.ts`.
- Summary query style: the existing `summaryColumns` in `client-repository.ts` (extended, not copied).
- Balance rule: `balanceOf` in `apps/web/src/features/orders/model/order-view.ts` is the same formula on the web side; the API computes it in SQL, so no shared function is needed.

## Test plan

Unit (`packages/utils/src/phone.test.ts`): `normalizeClientPhone` — `"010 1234 5678"` → `+201012345678`; `"٠١٠١٢٣٤٥٦٧٨"` → same; `"+44 20 7946 0958"` → `+442079460958`; `"0044 20 7946 0958"` → same; `"02 2345 6789"` (Cairo landline) → null; `"12345"` → null; `"+0123456789"` → null; `isE164Phone`.

Schemas (`clients.test.ts`): 6 tags refused; a 31-char tag refused; duplicate tags removed; area 61 chars refused; update with only `tags: []` accepted; unknown filter refused.

API route tests with the memory app (`routes/clients-measurements.test.ts` or a new `routes/clients-workshop.test.ts`):

- Create with `phone: "0101 234 5678"` → 201, `phone: "+201012345678"`.
- Create with `phone: "123"` → 422 `CLIENT_PHONE_INVALID` with `messageAr`/`messageEn`.
- Second client with the same number in another form (`"+20 101 234 5678"`) → 409 `CLIENT_PHONE_TAKEN`; the same number for **another user** → 201.
- PATCH phone to null → 200, then the number can be reused.
- `q=1234 5678` and `q=٠١٠١٢٣٤` find her; `q=12` (too few digits) searches names only.
- Client X with orders (price 1000/paid 400 delivered; price 500/paid 500 sewing): `ordersCount 2`, `balancePiastres 600`, `lastOrder` = the newer one; `filter=open` includes X; `filter=owes` includes X; a client with only paid delivered orders is in neither.
- `filter=old_measurements`: client with a set 181 days old (memory `now`) and one with no set are in, one with a set 10 days old is out.
- Another user's client: GET 404, PATCH 404.

Drizzle adapter (`adapters/supabase/repositories.db.test.ts`, CI `db-reset`): the same summary and filter cases against Postgres, and the `23505` → 409 mapping.

pgTAP (`supabase/tests/database/clients-phone.test.sql`): check rejects `'0101'`, 6 tags, `''` tag; unique `(owner_id, phone)` rejects a duplicate for A but allows the same phone for B; as B, A's phone is not readable.

Permission matrix (memory routes + DB test):

| Caller     | GET list / GET one     | POST      | PATCH | filter / q         |
| ---------- | ---------------------- | --------- | ----- | ------------------ |
| owner      | 200 own rows           | 201       | 200   | own rows           |
| other user | 200 without them / 404 | 201 (own) | 404   | never returns them |
| no token   | 401                    | 401       | 401   | 401                |

Manual test cases (draft, `docs/test-cases/api/425-client-phone-summary.md`): TC-API-425-01 create with an Arabic-digit phone in Postman → stored as `+20…`; -02 duplicate → 409 with the Arabic message; -03 `?q=` with the last 6 digits; -04 `?filter=owes` on the seeded pro user returns the clients with unpaid seed orders; -05 `?filter=old_measurements` returns the 200-day client; -06 hobby token cannot read a pro client (404).

## Risks

- **Slow list once workshops have many orders:** sub-selects use `orders_client_id_idx` and `measurement_sets_client_id_idx`; one query per page as today. The filters are `exists`/sub-select conditions on the same indexes.
- **Phone in logs:** request logs already mask phones (`maskPhones`); the new error messages never echo the number.
- **Web compile break from the wider `Client` type:** fixtures listed above are updated in the same PR.
- **Parallel build with #424** (both add a migration, neither touches the other's objects): timestamps differ; whichever merges second just rebases.

## Size and labels

Size **M**, `build:sonnet` right. `needs-interactive`: no. No `needs:decision`.

## Decisions (the build writes them)

`docs/decisions/425-client-phone.md`: phone accepted as an Egyptian mobile or an international `+`/`00` number, stored E.164, landlines and bare local numbers refused; unique per workshop only; `CLIENT_PHONE_INVALID` 422 (not the OTP `PHONE_INVALID` 400, which is Egyptian-only); phone search from 4 digits with one leading 0 dropped; balance = Σ(price − paid) over all orders including delivered; tags limited per tag by Zod, by count and total length in the database; `lastMeasurementAt` reused instead of a new `lastMeasuredAt`.

## Deviations

None beyond small ones: the memory and Drizzle adapters are split into helper functions (`matchesSearch`, `matchesFilter`, `listCondition`, `summaryFilter`) to satisfy the 60-line function limit; `database.types.ts` was edited by hand because Docker is not available in this session (CI `db-reset` checks it against the migration through `schema.test.ts`).

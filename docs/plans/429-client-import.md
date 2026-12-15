# Plan #429 · Import clients from a CSV file or phone contacts

Plan comment: [issue #429](https://github.com/merna550/tafsila/issues/429#issuecomment-7735129705) (same text as below).

## Approach

One endpoint, two callers of it. `POST /api/clients/import` takes up to 500 `{ name, phone, area? }` rows and a `dryRun` flag. The dialog first sends the rows with `dryRun: true` and gets back, per row, "new", "already added" or "invalid number" plus how many more clients the plan allows; it greys out the duplicates, the user selects, and the same endpoint runs with `dryRun: false`. So the browser never needs the whole client list to find duplicates, and the server stays the only judge of phone rules (#425's `normalizeClientPhone`) and plan limits (ADR-365 point 6).

The write is one `insert … on conflict (owner_id, phone) where phone is not null do nothing returning` statement: a number added in another tab between the dry run and the import is reported as skipped, not as an error.

## Data / migration

None. Uses `clients.phone`, `area` and `clients_owner_phone_key` from #425.

## API contract

`packages/schemas/src/clients.ts`:

- `importClientRowSchema` `{ name, phone, area? }`: `name` and `area` reuse the client field schemas; `phone` reuses `phoneInputSchema` (raw text, normalised in the service).
- `importClientsInputSchema` `{ clients: importClientRowSchema[] (1-500), dryRun: boolean = false }`.
- `importClientsResultSchema` `{ rows: [{ index, status: "new" | "created" | "phone_taken" | "duplicate_in_file" | "invalid_phone", phone: string | null, clientId: string | null }], createdCount, skippedCount, remaining: number | null }`. `index` points into the request; `phone` is the normalised number; `remaining` is how many more clients the plan allows once this call is done (a dry run writes nothing, so it is the room left now; null = unlimited).

Rules (service `import-clients.ts`):

1. Normalise each phone with `normalizeClientPhone`; null → `invalid_phone`. Phone is **required** for import: the duplicate check needs it, and contacts and spreadsheets always carry one.
2. A number seen earlier in the same request → `duplicate_in_file`.
3. A number she already has → `phone_taken` (dry run: `ClientRepository.existingPhones`; real run: rows the insert did not return).
4. Plan limit: if `count + new rows > maxClients`, the **real run creates nothing** and answers 409 `CLIENT_LIMIT_REACHED` with `details: { maxClients, current, requested }`; the dry run answers 200 with `remaining`, so the dialog can say "you can add 4 more" before she presses import. All-or-nothing keeps the result predictable (no "which 4 were imported?").

New error (catalogue + `docs/errors.md`): `CLIENT_LIMIT_REACHED` 409 — ar: «وصلتِ لحد العميلات في باقتك. اختاري عددًا أقل أو رقّي الباقة» / en: "This would go over your plan's client limit; import fewer or upgrade". Single `POST /api/clients` keeps `FORBIDDEN` (403) as today; moving it to the new code is a separate small change (noted in the decision, not done here, so the existing web mapping does not change in this PR).

## Files

Change:

- `packages/schemas/src/clients.ts` (+ `clients.test.ts`).
- `packages/api/src/ports/client-repository.ts`: `existingPhones(ctx, phones)` and `importMany(ctx, rows)` (returns the created ids by phone).
- `packages/api/src/adapters/supabase/client-repository.ts` (one `insert … on conflict do nothing returning` in `withUser`), `adapters/memory/client-repository.ts` (same behaviour).
- `packages/api/src/domain/errors.ts`, `docs/errors.md`.
- `packages/api/src/routes/clients.ts`: `POST /clients/import`.
- `packages/api/openapi.json`, `postman/journey.json` (dry run then import of 3 rows with one seeded phone), `postman/err-cases.json` (501 rows 400, over the limit 409 with the hobby user), collection.
- `apps/web/src/features/clients/components/ClientsHeading.tsx`: "استيراد" button beside "عميلة جديدة" (board `ImportContacts`).
- `apps/web/src/features/clients/hooks/use-client-mutations.ts`: `useImportClients` (dry run and import, invalidates the list query).
- `apps/web/src/features/clients/index.ts`; `apps/web/messages/ar.json`, `en.json` (`clients.import.*`).
- `docs/SRS.md` FR-WS-04 (API name, rules), §8 routes; `docs/backend/tutorials/workshop-clients.md` (import section with curl); `docs/backend/README.md` clients line.

Create:

- `packages/api/src/services/import-clients.ts` — rules above. Checked `create-client.ts`: one row, no duplicate report; the import reuses its pieces (`canAddClient`, `normalizeClientPhone`), it does not loop over `createClient` (500 round trips, no atomic limit check).
- `packages/utils/src/csv.ts` (+ test): `parseCsvRows` moved from `apps/web/src/features/admin-sizes/model/size-chart-csv.ts`. **Shared with #428**: whichever builds first moves it, the other reuses it.
- `apps/web/src/features/clients/model/client-import.ts` (+ test): `rowsFromCsv(text)` — header row optional; columns found by header (`name`/`الاسم`, `phone`/`الهاتف`/`الموبايل`/`رقم`, `area`/`المنطقة`), else column 1 = name, 2 = phone; blank lines dropped; more than 500 rows → a `tooMany` problem. `rowsFromContacts(contacts)` — first number of each contact that `normalizeClientPhone` accepts, else the first number (the server will mark it invalid).
- `apps/web/src/features/clients/hooks/use-contact-picker.ts` — `supported` (`"contacts" in navigator && "ContactsManager" in window`) and `pick()` (`navigator.contacts.select(["name", "tel"], { multiple: true })`). The only place that touches the browser API.
- `apps/web/src/features/clients/components/ImportClientsDialog.tsx` (+ small `ImportRowList.tsx`): `Dialog`, `Tabs` (phone contacts / CSV file), search `Input`, `Checkbox` rows with name and number, greyed "موجودة بالفعل" and "رقم غير صحيح" rows not selectable, footer "تم اختيار N" and "استيراد N عميلات", toast with created and skipped counts. Contacts tab without the API: text "اختيار جهات الاتصال يعمل من Chrome على أندرويد. من الكمبيوتر احفظي الأرقام كملف CSV" and a button to the file tab. The file tab says **CSV** (the board's "ملف Excel" label is replaced, ADR-410 point 10: no `.xlsx`) with the hint "من Excel: حفظ باسم ← CSV UTF-8".
- `apps/web/e2e/clients-import.spec.ts`.
- `docs/test-cases/ui/429-client-import.md`; `docs/decisions/429-client-import.md` (by the build).

## Reuse

- Phone rules: `normalizeClientPhone` (`packages/utils/src/phone.ts`, #425); input `phoneInputSchema`; field schemas of `clients.ts`.
- Plan limit: `canAddClient` + `PlanLimits` port (`domain/plan-limits.ts`).
- Unique index `clients_owner_phone_key` (#425) for race-safe skipping; SQL state helper `sql-state.ts` not needed (no error path).
- CSV splitting: the #32 parser (moved to utils), BOM handling included.
- UI: `Dialog`, `Tabs`, `Checkbox`, `Input`, `Button`, `EmptyState`, `toast` from `packages/ui`; number display with `formatEgyptianMobile` (`packages/utils/src/phone.ts`, as the client row shows it).

## Test plan

Unit (`client-import.test.ts`): header `name,phone` with BOM; Arabic header `الاسم,الموبايل,المنطقة`; no header (two columns); quoted name with a comma; `;` delimiter; 501 rows → `tooMany`; contact with two numbers where only the second is mobile → the second.

Schemas: 0 rows and 501 rows refused; `dryRun` defaults to false.

Route tests (memory app, new `routes/clients-import.test.ts`):

- 3 rows, one with a phone she has (other format `+20 10…`) → dry run: `new, new, phone_taken`, nothing written; real run → `createdCount 2`, list shows them with normalised phones.
- Same number twice in the file → second `duplicate_in_file`; `"123"` → `invalid_phone`.
- Hobby user with 8 clients (limit 10), 3 new rows → dry run `remaining: 2`; real run 409 `CLIENT_LIMIT_REACHED` with `details.maxClients 10`, nothing created; pro user (unlimited) → `remaining: null`.
- User B importing A's number → created (unique per workshop only).
- No token → 401; 501 rows → 400.

Drizzle DB test (`clients-workshop.db.test.ts`): `importMany` with a phone inserted by a parallel transaction → skipped, no error.

pgTAP: none new (no schema change; `clients-phone.test.sql` already covers the unique index and RLS).

E2E (`clients-import.spec.ts`, Chromium): open `/ar/clients` as the seeded pro user → "استيراد" → CSV tab → upload a 3-row fixture with one seeded number → that row greyed "موجودة بالفعل" → import 2 → toast and list show them. Contacts tab: without the API the fallback text shows; with `page.addInitScript` stubbing `navigator.contacts.select` and `window.ContactsManager`, picking 2 contacts lists them. RTL and `en` smoke.

Permission matrix:

| Caller         | dry run           | import                  |
| -------------- | ----------------- | ----------------------- |
| owner          | 200               | 200 (or 409 over limit) |
| other workshop | only her own data | creates in her own only |
| no token       | 401               | 401                     |

Manual test cases (`docs/test-cases/ui/429-client-import.md`): TC-UI-429-01 import a CSV saved from Excel with Arabic names; -02 duplicate greyed; -03 Android Chrome contacts picker; -04 desktop shows the fallback; -05 over the hobby limit shows the message and creates nothing; -06 a 500-row file imports within a few seconds.

## Risks

- **Contact Picker only on Android Chrome:** feature-detected, fallback to the file tab; tested with a stub.
- **Partial import surprises:** all-or-nothing on the limit, per-row report otherwise.
- **Excel's CSV in a local code page** (not UTF-8): the hint asks for "CSV UTF-8"; a file with replacement characters shows names as read, the user sees it in the list before importing.
- **Phone numbers in logs:** request logs already mask phones; the result echoes numbers only to their owner.
- **Overlap with #428** on `packages/utils/src/csv.ts`; rebase conflicts in `openapi.json`, Postman and `errors.ts`: regenerate.

## Size and labels

Size **M**, `build:sonnet` right. `needs-interactive`: no. No `needs:decision`. Area labels: `area:ui`, `area:api` right.

## Decisions (the build writes them)

`docs/decisions/429-client-import.md`: one endpoint with a dry run instead of loading every client in the browser; phone required on import; per-row statuses `created`, `phone_taken`, `duplicate_in_file`, `invalid_phone`; the plan limit is all-or-nothing with 409 `CLIENT_LIMIT_REACHED` (single create keeps 403 `FORBIDDEN` for now, aligning it is a follow-up); CSV columns found by English or Arabic header, else by position; the board's "Excel" tab is labelled CSV.

## Deviations

- `packages/utils/src/csv.ts` already existed (moved by #428); reused as is, nothing moved.
- Import button is composed in `ClientsScreen` next to "new client" instead of editing `ClientsHeading` (it already takes an `action` node).
- `CLIENT_LIMIT_REACHED` details are top-level `maxClients`, `current`, `requested` in the error body.
- Postman error case uses an empty `clients` array (400) instead of 501 rows (a 500-row body in the file); the 501 case is in the schema and route tests. The 409 case is in route tests (Newman has no hobby user at the limit).

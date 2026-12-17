## Plan (#449) — Reports API

**Approach.** Four routes under `/api/reports`, same layering as #438/#445: route → service → `ReportRepository` port → Drizzle adapter (always through `withUser`) + memory adapter. Report numbers come from a per-owner-per-year counter row updated with one atomic `insert ... on conflict do update set last_no = last_no + 1 returning`, in the same transaction as the log insert. Rules (period, totals, month buckets, number format) live in `domain/reports.ts` and run in the service, not SQL (the ADR-438 pattern, so memory and Postgres share one implementation).

### Contract

- `POST /api/reports/preview` body `{ kind, clientId?, from, to, include }` -> report data, no number, nothing stored.
- `POST /api/reports` same body -> same data + `number` (`YYYY/NNN`, year = Cairo year of the issue day) + `id`, stored. 201.
- `GET /api/reports?limit&offset` -> previous reports newest first `{ items: [{id, number, kind, client?, from, to, createdAt, sentVia}], total }`.
- `GET /api/reports/:id` -> data regenerated from today's data; `number`, `kind`, period, `include` are the stored ones.
- Mount order: `/reports/preview` before `/reports/{id}`. `sent_via` (`null | 'whatsapp' | 'print'`) is set by the screen issue #454 through the existing create body (`sentVia` optional); no separate route.
- Kinds: `client_statement` (clientId required; orders created or paid in the period, payments, totals, remaining), `measurement_card` (clientId required; newest set, period ignored but stored), `workshop_income` (no client; payments by method and by month, via the same buckets as #438). `team_production` is NOT accepted (400 `VALIDATION_ERROR`) until the team UI issue extends the enum.
- `include`: booleans per kind (`orders`, `payments`, `totals`, `notes`), strict Zod object; unknown keys rejected.
- Header: `{ name, area, phone }` from `workshop_profiles` (#431), included in every response.
- Permissions: caller needs `reports`; `client_statement` and `workshop_income` also need `money`. Missing -> 403 `FORBIDDEN` (existing code; check `errors.ts` first, add `REPORT_*` code only if none fits). Another workshop's / unknown client or report id -> 404 (`CLIENT_NOT_FOUND` / new `REPORT_NOT_FOUND` in `ERROR_CATALOGUE` + `docs/errors.md`).

### Data (migration `20261224120000_workshop_reports.sql`)

- `workshop_reports(id uuid pk, owner_id, year smallint, seq int, number text generated/or stored 'YYYY/NNN', kind check in (client_statement, measurement_card, workshop_income), client_id null, from_day date, to_day date, include jsonb, sent_via text check, created_by uuid, created_at)`; `unique (owner_id, year, seq)` (never reused, no deletes); composite FK `(client_id, owner_id) -> clients (id, owner_id)` so a cross-workshop client is impossible at the database level; check `from_day <= to_day`; client required for the two client kinds (check).
- `workshop_report_counters(owner_id, year, last_no, primary key (owner_id, year))`; RLS on, no policy for `authenticated` writes except via the same tx (insert/update policy `private.workshop_can(owner_id,'reports')`).
- RLS on `workshop_reports`: select/insert `using/with check (owner_id = any (((select private.workshop_owner_ids('reports'))::uuid[])))`; NO update/delete grant (immutable log). Money parts: service calls `private.workshop_can(userId,'money')` via the same `canSeeMoney` query pattern as `stock-repository.ts`; money tables are already RLS-protected by `money`, so a caller without it gets 403 before any read. `created_by` must equal `auth.uid()` (with-check).
- Report data is read with user-scoped queries only (no `withApiRole`), so RLS filters every table; never bypass.

### Files

Create: `supabase/migrations/20261224120000_workshop_reports.sql`; `packages/schemas/src/report.ts` (+ export in index); `packages/api/src/domain/reports.ts` (+ `.test.ts`); `ports/report-repository.ts`; `adapters/supabase/report-repository.ts` + `reports-schema.ts` + `reports.db.test.ts`; `adapters/memory/report-repository.ts`; `services/reports.ts` (+ `.test.ts`); `routes/reports.ts` (+ `.test.ts`); `docs/decisions/449-reports-api.md`; `docs/test-cases/api/449-reports.md`.
Change: `container.ts` (wire `reports`), `app.ts` (mount), `domain/errors.ts` + `docs/errors.md`, `docs/SRS.md` §8 + FR-WS-12 status, `docs/backend/seed-data.md`, `supabase/seed.sql`, `postman/err-cases.json`, regenerated `openapi.json` / Postman collection, `docs/backend/tutorials/add-endpoint.md` (only if steps change; probably not), `docs/milestones/M10-workshop-management.md` table row, `docs/test-cases/INDEX` via `scripts/test-case-index.sh`.
Start with `pnpm gen endpoint report 449` then adapt.

### Reuse (checked, not recreated)

- Payments and balances: reuse `OrderPaymentReportRepository.collected` / `openOrders` and `domain/payment-reports.ts` (`methodSplit`, `lastMonths`, `monthStart`, `daysLate`) and `domain/cairo-day.ts`; the income report is these calls over the requested period. A new report repository would duplicate them; I add only the statement-specific reads (orders and payments of one client) to `ReportRepository`.
- Newest measurement set: `MeasurementSetRepository` (existing) used by the service; no new query.
- Client lookup/ownership: `ClientRepository` (404 pattern from #29). Workshop header: `WorkshopProfileRepository.get` (#431).
- Money permission: same `workshop_can(.., 'money')` query as `stock-repository.ts` `canSeeMoney` (extract into a shared helper if a third copy appears; here I import the helper if one exists, otherwise move it to `adapters/supabase/can-see-money.ts` and have stock/quote use it, since this is the third use).
- Piastres/EGP formatting stays in the web issue (#454); API returns integers in piastres.
- Create entries: `report-repository` (no existing port writes a report log or numbering), `domain/reports.ts` (numbering/period rules are new; `payment-reports.ts` holds payment rules only).

### Decisions (to write as ADR-449)

1. Number = Cairo year of issue + zero-padded 3-digit sequence per owner and year (`2026/001`; 4 digits when above 999, still unique). Counter row with atomic upsert; gaps are possible only if a transaction rolls back after the upsert (the same tx also inserts the log, so a failure leaves no gap).
2. Log is immutable; no delete route. `GET /:id` regenerates from current data; period/number/include fixed.
3. Period max 366 days; `from <= to`; days are Cairo days.
4. `measurement_card` ignores the period but stores it for the log.
5. Preview and issue share one `buildReport` function so they cannot differ.

### Tests

- Unit (`domain/reports.ts`): number format `2026/001`, `2026/1000`; Cairo year boundary (2026-12-31T22:30Z is 2027/001); period validation (from>to, >366 days); totals = sum of period payments, remaining = prices - paid.
- Service (memory): statement totals equal ledger of the period (voided payments excluded); income by method percent sums to 100 and six-month buckets; measurement card returns newest set; `team_production` rejected; missing `money` -> 403 for statement/income but card allowed with `reports` only; `GET /:id` keeps number after new payments change totals.
- Route: 201/200 shapes, 400 bad body, 401, 403, 404 (unknown id, other workshop's client, other workshop's report id), error bodies `{code, message_ar, message_en, request_id}`; `errors.test.ts` green.
- DB (`reports.db.test.ts`, local Supabase): **parallel test**: 20 concurrent `POST /api/reports` for one workshop give 20 distinct sequential numbers `001..020`, none repeated; two workshops each start at 001; a new year restarts; RLS: user B selects/inserts/updates nothing of user A's reports or counters; cross-owner `client_id` rejected by the composite FK; update/delete denied; `created_by` spoof rejected.
- Postman `ERR` cases: client of another workshop (404), `team_production` (400). `pnpm api:check` clean.
- No e2e/visual (no UI; #454 covers).
- Manual cases (docs/test-cases/api/449-reports.md): TC-API-449-01 client statement totals match the payments page; 02 measurement card newest set; 03 income by method/month; 04 numbers sequential across two sessions; 05 another workshop's client is 404; 06 no `money` permission -> 403; 07 `GET /:id` after a new payment shows new totals, same number; 08 `team_production` refused.

### Security

RLS on both new tables through `private.workshop_owner_ids('reports')`; composite FKs keep client and owner together; all reads run as the user (`withUser`), never the API role, so a missing permission or other owner's row simply does not exist (404, not 403, for ids). The log stores no message text and no phone numbers of clients, only ids; the client name/phone are joined at read time. `include` is a closed schema (no free text). Rate limit like other write routes.

### Docs

SRS §8 table + FR-WS-12 status line, ADR-449, `docs/errors.md`, seed-data.md (one seeded report `2026/001` for the demo workshop), OpenAPI + Postman, test cases + index, M10 brief row.

### Risks

- Numbering race: handled by the atomic counter + unique index + parallel test.
- Large statements: bounded by the 366-day cap; rows summed in the service like #438.
- Team (#442) later: owner id for numbering/profile is the workshop owner from the client row, not the caller, so teams need no rework.

**Size M (unchanged). Labels:** plan:sonnet, build:sonnet fit; `needs-interactive.mjs` says `no`. No `needs:decision`. Status for Merna to set: plan is size M and plan:sonnet, so `status:ready` per the procedure (the label was left untouched by instruction).

## Deviations

- The number is not a stored or generated column: `year` and `seq` are stored and `formatReportNumber` writes the text, so there is one implementation (a SQL `lpad` would truncate above 999).
- The "client required for the client kinds" database check is dropped; the DB keeps only "income has no client". The composite foreign key uses `on delete set null (client_id)` so the log survives a deleted client; the API schema enforces the client for the client kinds. Opening such a report answers 404 `NOT_FOUND`.
- Real error names: `VALIDATION_FAILED` (not `VALIDATION_ERROR`); an unknown or foreign client is the existing `NOT_FOUND` (there is no `CLIENT_NOT_FOUND`); `REPORT_NOT_FOUND` is new.
- Response shape: preview is `{ report }`; create and `GET /:id` are `{ id, number, sentVia, createdAt, report }`; the list uses the shared page shape `{ items, total, limit, offset }`.
- Statement reads go through one `ReportRepository.clientLedger` (orders and live payments of the client) and the rules run in `domain/reports.ts`; payments and income reuse `OrderPaymentReportRepository.collected` and `domain/payment-reports.ts`.
- `created_by` has no foreign key (like `stock_movements.by`); counter policies allow select, insert and update with `reports`.
- The `money` check is extracted to `adapters/supabase/workshop-can.ts` and stock and pricing use it (third copy).
- The memory report repository takes a `denied` permission list so route tests can prove the 403 paths.
- Docs: a new tutorial `docs/backend/tutorials/workshop-reports.md` instead of editing `add-endpoint.md`; the M10 brief table already lists #449, so no row change; added a pgTAP file `supabase/tests/database/workshop-reports.test.sql`.

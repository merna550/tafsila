# Plan — #438 Payments list, period summary, outstanding by client (API)

_Copy of the approved plan comment on the issue._

**Approach.** Three read routes over `order_payments` (#430) and `orders`, computed in SQL (Drizzle) in the adapter; no new tables. Periods in Africa/Cairo, money in piastres.

**Files**

- `packages/schemas/src/order-payment-reports.ts` (+tests): query schemas (`from`,`to` dates, `method`, `q`, `limit` ≤100, `offset`), `paymentListItemSchema` (payment fields + client name/id + order number/title + `status`), `paymentSummarySchema` (collected, count, outstanding, late {amount, clients}, methodSplitPercent, monthly[6]), `outstandingClientSchema` (client, remaining, oldestLateOrder, daysLate).
- `ports/order-payment-reports-repository.ts`, `adapters/supabase/…` (queries with `withUser` so RLS 'money' applies), `services/order-payment-reports.ts` (status derivation: deposit/partial/full from running sum; late rule from ADR-410 point 5: remaining > 0 and (due date passed or stage delivered); Cairo day boundaries via Clock port, no `Date.now()`), `routes/order-payment-reports.ts`. Mount under `/order-payments` BEFORE the `/order-payments/{id}/void` route so `summary` and `outstanding` are not read as ids.
- OpenAPI path-list test, Postman journey, seed (a delivered unpaid order, a late order, payments in 3 methods over 3 months), `docs/backend/seed-data.md`, tutorial, SRS, ADR.

**Reuse.** #430 table and route wiring; `workshop_can('money')`; Cairo date helpers in `packages/utils` (`formatCairoDate` family; add `cairoDayRange` only if missing — check first); pagination style of `GET /api/clients`.
**Decisions (ADR-438).** Voided payments excluded everywhere. "Collected" counts by `paid_on`, not `created_at`. Months with no payments return 0 (always 6 items). Method split rounds to integers summing to 100 (largest remainder).

**Tests.** Unit: status derivation, split rounding (property: sums to 100), late rule cases (delivered unpaid; due passed; not due yet). Route integration with seed expectations hand-computed; other workshop's data absent (permission test); route order (`/summary` not 404). Manual TCs TC-PAY-438-01..03.
**Risks.** Timezone edges at Cairo midnight → test with fixed clock. Size M, build:sonnet, needs-interactive no.

## Deviations

- The plan said "computed in SQL". The repository returns per-day-per-method sums, the open orders and a page of payments with the sum of earlier payments of the same order (window function); the service applies the rules (status, late, split, months). One implementation of each rule serves both the memory and Postgres adapters (ADR-438 point 7).
- No `workshop_can('money')` call is written in the code: the existing ledger policies already apply it through `withUser`, so the new queries inherit it.
- `cairoDayRange` was not added: periods are Cairo `YYYY-MM-DD` strings compared directly, and `paid_on` is already a Cairo date column. The existing `cairoDay` helper gives "today".
- The seed's Kaftan deposit changed from 150000 (paid in full) to 100000 on 2026-10-30, instead of adding a new delivered order, so the workshop profile stats (1 delivered piece) and order numbers stay as they were.
- The route test uses status 400 for a reversed period (the API's `VALIDATION_FAILED` status), not 422.

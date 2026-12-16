# Plan #430 · Order payments ledger (DB + API)

**Approach.** New table `order_payments` (append-only, void instead of delete). A DB trigger keeps `orders.paid_piastres = sum(amount) of live payments` in the same transaction and takes a row lock on the order, so parallel payments cannot pass the price. API writes only through the three new routes. `PATCH /api/orders/:id` stops accepting `paidPiastres`.

**Files**

- `supabase/migrations/<ts>_order_payments.sql`: table (composite FK `(order_id, owner_id)` as `orders`/`clients` do), `amount_piastres > 0`, `method` check, RLS select/insert via `private.workshop_can(owner_id,'money')`, no update/delete policy for `authenticated` except void through a `security definer` function `private.void_order_payment(id, reason, by)`; trigger `private.sync_order_paid` (`select … for update` on the order, recompute, raise `ORDER_PAID_TOO_HIGH` check when above price); backfill one `other`/"opening balance" row per order with `paid_piastres > 0`; extend `private.log_order_event` triggers (from 20261216120000) for `payment` and `payment_void`.
- `packages/schemas/src/order-payment.ts` (+ export, + tests): `orderPaymentSchema`, `createOrderPaymentInputSchema`, `voidOrderPaymentInputSchema`; `order.ts`: remove `paidPiastres` from the patch schema (`.strict()` → 422 with pointer message).
- `packages/api/src/ports/order-payment-repository.ts`, `adapters/supabase/order-payment-repository.ts`, `services/order-payments.ts`, `routes/order-payments.ts`; wire in `container.ts` and `app.ts` exactly like `size-charts` (#428). `services/orders.ts`: drop paid from the PATCH merge (keep `assertPaidWithinPrice` for create, where `paidPiastres` becomes the opening deposit payment).
- Errors: reuse `ORDER_PAID_TOO_HIGH`; add `ORDER_PAYMENT_NOT_FOUND` (404), `ORDER_PAYMENT_VOIDED` (409), `PAID_FIELD_MOVED` (422) in `domain/errors.ts` + `docs/errors.md`.
- Web (same PR, small): `apps/web/src/features/orders/components/RecordPaymentDialog.tsx` + its hook call `POST /orders/:id/payments` with an amount (not a new total), method select (reuse `Select`), date; add `useRecordPayment` in `features/orders/hooks`. Messages ar/en keys under `orders.payment`.
- OpenAPI/Postman (journey step: pay, over-pay 422, void), `supabase/seed.sql` payments matching seeded paid amounts, `docs/backend/seed-data.md`, tutorial, SRS, ADR file.

**Reuse.** Repository/service/route/wiring: copy the #428 size-charts shape. Permission: `private.workshop_can` ('money' exists). Events: existing `order_events` + trigger from #427 (extended, not a second history). Money type: existing piastres integers in `packages/utils`. UI: existing dialog; no new component.
**Create list check:** `order_payments` has no equivalent (`paid_piastres` is a bare total); no payments service exists (code-search).

**Decisions (ADR-430).** (1) Create-order deposit becomes a first payment row (method `cash`, note "deposit"). (2) Voided payments stay visible with reason; void is by `security definer` function, not table update. (3) `paid_on` may not be in the future. (4) `received_by` is free text defaulting to the account name (team roles come later, #442).

**Tests.** pgTAP: sum after create/void; over-price rejected; the trigger takes `for update` on the order and rejects the second of two inserts that together exceed the price (true parallelism is checked in the API integration test with `Promise.all`); other owner invisible; update/delete denied; backfill. Unit: schemas, service (void twice 409, over remaining 422). Route integration incl. permissions 404 for other owner. e2e: record payment in dialog updates the remaining amount; void not in UI yet (payments UI issue). Manual TCs: TC-PAY-430-01..04.

**Docs:** SRS FR-WS-08/FR-ORD-04, OpenAPI, Postman, seed, tutorial, errors.md, ADR.
**Risks.** Existing clients of PATCH paid (web dialog only, changed here). Trigger recursion with order check constraint: trigger updates only `paid_piastres`. Size M, `build:sonnet` stays; touches RLS/DB so run `security` subagent before PR. `needs-interactive`: no.

## Deviations

- **Void without a `security definer` function.** The repo rule keeps `private` functions closed to `authenticated`, and the API runs as that role. Instead of `private.void_order_payment`, users get a column-level `update (voided_at, void_reason, voided_by)` grant, one update policy with the same `money` check, and a `guard_payment_void` trigger that stamps `voided_at` and `voided_by`, requires a reason and refuses a second void. Amounts and every other column stay unwritable.
- **Own event trigger.** `payment` and `payment_void` events come from a new `private.log_payment_event` (on `order_payments`), not from extending `log_order_event` on `orders`; the payment row is where the change happens.
- **Direct writes of `orders.paid_piastres` are refused** by a `guard_order_paid` trigger (SQLSTATE 42501, only the payments trigger at trigger depth 2 may write it), so no other path can drift from the ledger. The seed therefore inserts orders at 0 and adds payments.
- **`PATCH` keeps `paidPiastres` in the schema as a deprecated field** and the service answers 422 `PAID_FIELD_MOVED`; a strict schema would have answered 400. Extra codes: `PAYMENT_DATE_IN_FUTURE` (422).
- **Errors in Postman:** over-pay is covered by service and route tests; the Postman journey checks the happy path plus three ERR cases that need no live order (ERR items run after the journey, when the order is deleted).
- **Web:** the order edit dialog no longer shows or sends the paid field (only create takes a deposit); the record-payment dialog got a method select and a date.
- **e2e:** no Playwright spec for the dialog; the web unit tests and the API route tests cover it (the orders UI has no e2e spec yet).

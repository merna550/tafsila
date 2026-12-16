# Test cases - Order payments ledger API

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #430                        |
| SRS          | FR-WS-08, FR-ORD-04         |
| Area         | api                         |
| Last updated | 2026-12-16 (by PR for #430) |

## Test data

Seed accounts from `supabase/seed.sql` (see `docs/backend/seed-data.md`): `pro@tafsila.test` has orders `…c2` to `…c6` with payments and a voided payment `…e7` on the abaya (`…c2`); `hobby@tafsila.test` has none.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                                | Priority | Preconditions     | Steps                                                                  | Expected result                                                                   | Automated by                                                     | dev | staging |
| ------------- | ------------------------------------ | -------- | ----------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------- | --- | ------- |
| TC-PAY-430-01 | Record a payment and see the balance | High     | `pro@`, order c3  | POST /orders/{id}/payments with 10000 and `cash`; GET the order        | 201 with date and receiver filled; `paidPiastres` rose by 10000                   | `routes/order-payments.test.ts`                                  | ⬜  | ⬜      |
| TC-PAY-430-02 | Pay more than remains                | High     | order c3          | POST a payment above price minus paid                                  | 422 `ORDER_PAID_TOO_HIGH`, paid unchanged                                         | `routes/order-payments.test.ts`, `order-payments.test.sql`       | ⬜  | ⬜      |
| TC-PAY-430-03 | Void a payment                       | High     | order c2          | POST /order-payments/{id}/void with a reason; GET payments and events  | Paid drops; the row stays with `voidReason`; events `payment`, `payment_void`     | `routes/order-payments.test.ts`                                  | ⬜  | ⬜      |
| TC-PAY-430-04 | Void twice                           | Medium   | voided payment e7 | POST void on `…e7`                                                     | 409 `ORDER_PAYMENT_VOIDED`                                                        | `routes/order-payments.test.ts`                                  | ⬜  | ⬜      |
| TC-PAY-430-05 | Another workshop's order or payment  | High     | `hobby@` token    | POST/GET payments of a pro order; void a pro payment                   | 404 on all three                                                                  | `routes/order-payments.test.ts`, `order-payments.test.sql`       | ⬜  | ⬜      |
| TC-PAY-430-06 | Parallel payments                    | High     | local Supabase    | Two payments of 60% of the price at once                               | One 201, one 422 `ORDER_PAID_TOO_HIGH`                                            | `adapters/supabase/order-payments.db.test.ts`                    | ⬜  | ⬜      |
| TC-PAY-430-07 | Paid cannot be patched               | Medium   | any order         | PATCH /orders/{id} with `paidPiastres`                                 | 422 `PAID_FIELD_MOVED`                                                            | `routes/orders.test.ts`                                          | ⬜  | ⬜      |
| TC-PAY-430-08 | Record payment dialog (web)          | High     | `pro@`, web       | Open an order, Record a payment, choose InstaPay, type an amount, save | Toast "Payment recorded"; remaining amount drops; the edit dialog has no paid box | `orders-components.test.tsx` (manual: dialog with method + date) | ⬜  | ⬜      |
| TC-PAY-430-09 | Payments cannot be edited or deleted | High     | local Supabase    | `update` an amount, `delete` a row as a user                           | Permission denied                                                                 | `order-payments.test.sql`                                        | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

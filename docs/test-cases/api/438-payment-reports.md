# Test cases - Payment reports API

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #438                        |
| SRS          | FR-WS-09, FR-WS-10 (data)   |
| Area         | api                         |
| Last updated | 2026-12-16 (by PR for #438) |

## Test data

Seed accounts from `supabase/seed.sql` (see `docs/backend/seed-data.md`, row "Payment reports"): `pro@tafsila.test` owes 625000 piastres over 4 clients, 210000 of it late; `hobby@tafsila.test` has no orders.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                           | Priority | Preconditions  | Steps                                                                    | Expected result                                                                                              | Automated by                                     | dev | staging |
| ------------- | ------------------------------- | -------- | -------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------ | --- | ------- |
| TC-PAY-438-01 | Sums match, voided payments out | High     | `pro@`         | GET /order-payments/summary; compare with the seed row in seed-data.md   | Collected, outstanding, late and the six months equal the hand-computed numbers; voided `…e7` is not counted | `routes/order-payment-reports.test.ts`           | ⬜  | ⬜      |
| TC-PAY-438-02 | Late rule                       | High     | `pro@`         | GET /order-payments/outstanding                                          | Kaftan `…c6` (delivered, 50000 owed) and linen suit `…c3` (due date passed) are late; the dress is not       | `domain/payment-reports.test.ts`, route test     | ⬜  | ⬜      |
| TC-PAY-438-03 | Another workshop is invisible   | High     | `hobby@` token | GET the three routes as `hobby@`                                         | Empty list, zero summary, empty outstanding; no pro data                                                     | `routes/order-payment-reports.test.ts`           | ⬜  | ⬜      |
| TC-PAY-438-04 | Filters and paging of the list  | Medium   | `pro@`         | GET /order-payments with `method`, `from`/`to`, `q` and `limit`/`offset` | Only matching live payments, newest first, `total` before paging, status deposit / partial / full            | `routes/order-payment-reports.test.ts`           | ⬜  | ⬜      |
| TC-PAY-438-05 | Cairo midnight                  | Medium   | fixed clock    | Move the clock across 22:00 UTC                                          | An order turns late at Cairo midnight, not UTC midnight                                                      | `routes/order-payment-reports.test.ts`           | ⬜  | ⬜      |
| TC-PAY-438-06 | Reversed period                 | Low      | any token      | GET /order-payments/summary?from=2026-12-05&to=2026-12-01                | 400 `VALIDATION_FAILED`                                                                                      | `schemas/order-payment-reports.test.ts`, Postman | ⬜  | ⬜      |

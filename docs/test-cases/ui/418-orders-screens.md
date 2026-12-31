# Test cases — Orders screens

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #418                        |
| SRS          | FR-ORD-01..05               |
| Area         | ui                          |
| Last updated | 2026-12-12 (by the #418 PR) |

## Test data

Seeded pro account from `supabase/seed.sql` (`pro@tafsila.test`, see `docs/backend/seed-data.md`): five clients and six orders, one per stage.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                               | Priority | Preconditions | Steps                                                                                                                                                                                                                                                                                         | Expected result                                                    | Automated by                                           | dev | staging |
| ------------- | ----------------------------------- | -------- | ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------ | --- | ------- |
| TC-UI-418-01  | Board shows six stages              | High     | Seeded pro    | 1. Open /orders.                                                                                                                                                                                                                                                                              | Six columns with counts; cards link to the order; late card is red | `components/orders-components.test.tsx`                | ⬜  | ⬜      |
| TC-UI-418-02  | New order                           | High     | Seeded pro    | 1. New order. 2. Pick client, title, price, deposit. Save.                                                                                                                                                                                                                                    | Opens the order; it waits for deposit                              | `model/order-form.schema.test.ts`                      | ⬜  | ⬜      |
| TC-UI-418-03  | Deposit above price                 | High     | Dialog open   | 1. Price 100, deposit 200. Save.                                                                                                                                                                                                                                                              | Error under the deposit field; nothing saved                       | `model/order-form.schema.test.ts`                      | ⬜  | ⬜      |
| TC-UI-418-04  | Change stage                        | High     | Order open    | 1. Move to another stage. 2. Choose Fitting. Confirm.                                                                                                                                                                                                                                         | Pill and track show Fitting; board shows it in that column         | manual                                                 | ⬜  | ⬜      |
| TC-UI-418-04b | Match the target screenshots (#591) | Medium   | Orders exist  | 1. Open the board: "Show list" sits in the header, cards show tile, number, due and remaining. 2. Show the list: filter, search, stage marks, due in days. 3. Open an order: header card with stepper, account card with payments. 4. Move to another stage: pick a stage, press "Move to X". | As the target screenshots                                          | manual                                                 | ⬜  | ⬜      |
| TC-UI-418-05  | Record a payment                    | High     | Order open    | 1. Record a payment. 2. Enter an amount above the balance.                                                                                                                                                                                                                                    | Error; a valid amount raises Paid and lowers the balance           | `components/orders-components.test.tsx` (account card) | ⬜  | ⬜      |
| TC-UI-418-06  | Delete an order                     | Medium   | Order open    | 1. Delete. 2. Confirm.                                                                                                                                                                                                                                                                        | Back on the board without the card                                 | manual                                                 | ⬜  | ⬜      |
| TC-UI-418-07  | Another user's order                | High     | Two users     | 1. Open another user's /orders/{id}.                                                                                                                                                                                                                                                          | The standard not-found page                                        | `routes/orders.test.ts` (API 404)                      | ⬜  | ⬜      |
| TC-UI-418-08  | Arabic RTL and English              | Medium   | Any           | 1. Open /ar/orders and /en/orders.                                                                                                                                                                                                                                                            | Mirrored layout, no missing text                                   | `shared/i18n/messages.test.ts`                         | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

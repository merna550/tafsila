# Test cases — Payments page and payment history

| Field        | Value                        |
| ------------ | ---------------------------- |
| Issue        | #447                         |
| SRS          | FR-WS-08, FR-WS-09, FR-WS-11 |
| Area         | ui                           |
| Last updated | 2026-12-17 (by this PR)      |

## Test data

A fresh account with a client and an order of 3,200 EGP (the e2e creates them). For the receipt, a client with a phone. Screenshots: `screenshots/447/`.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                          | Priority | Preconditions                | Steps                                                                           | Expected result                                                                                                 | Automated by                           | dev | staging |
| ------------- | ------------------------------ | -------- | ---------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | -------------------------------------- | --- | ------- |
| TC-PAY-447-01 | Cards match the period         | High     | Payments in two months       | Open Payments; switch this month, 3 months, this year                           | Collected, owed, late and the method bar equal what `GET /api/order-payments/summary` returns per period        | `e2e/payments.spec.ts`, component test | ⬜  | ⬜      |
| TC-PAY-447-02 | Method split bar               | Medium   | Cash and InstaPay payments   | Look at the "Payment method" card                                               | One segment per method with a share; the percents add to 100; "No payments in this period" when none            | `payments-components.test.tsx`         | ⬜  | ⬜      |
| TC-PAY-447-03 | Record from the page           | High     | An order with a balance      | Press "Record a payment", pick the order, choose "Half", save                   | The toast confirms; collected rises and owed falls by the half; the row appears in Movements                    | `e2e/payments.spec.ts`                 | ⬜  | ⬜      |
| TC-PAY-447-04 | Record from the order          | High     | An order with a balance      | On the order page press "Record a payment", save the default                    | The order shows the balance 0; the history lists the payment                                                    | `e2e/payments.spec.ts`                 | ⬜  | ⬜      |
| TC-PAY-447-05 | All remaining, half, other     | High     | An order with 3,200 left     | Press each quick choice; type 4,000                                             | The field shows 3,200 / 1,600 / what is typed; 4,000 is refused; "paid in full" shows only for 3,200            | `payment-form.test.ts`, component test | ⬜  | ⬜      |
| TC-PAY-447-06 | Receipt on WhatsApp            | Medium   | Client with a phone          | Check "Send the client a receipt", save                                         | The WhatsApp dialog opens with the receipt text (amount, day, remaining); opening it records one event          | `target.test.ts`, manual               | ⬜  | ⬜      |
| TC-PAY-447-07 | Owed by client and reminder    | High     | A client with a balance      | Open "Owed by client"; press Remind on a row                                    | Rows show remaining, open orders and days late (red when late); the reminder dialog names the amount            | `payments-components.test.tsx`, manual | ⬜  | ⬜      |
| TC-PAY-447-08 | Void with a reason             | High     | An order with 2 payments     | On the order page press Void on a payment; confirm without, then with a reason  | The confirm button is off until a reason is written; the row is struck through with the reason; balance returns | `e2e/payments.spec.ts`                 | ⬜  | ⬜      |
| TC-PAY-447-09 | Void hidden without permission | Medium   | `canVoid` false (team, #442) | Render the history with `canVoid={false}`                                       | No Void buttons; voided rows still show their reason                                                            | `order-payment-components.test.tsx`    | ⬜  | ⬜      |
| TC-PAY-447-10 | Search                         | Medium   | Payments of two clients      | Type a client name, then nonsense                                               | Only that client's rows; "No matches" for nonsense                                                              | `e2e/payments.spec.ts`                 | ⬜  | ⬜      |
| TC-PAY-447-11 | Arabic RTL and mobile layout   | Medium   | Payments                     | Open the page, the dialog and the order history in ar and en at 1280 and 390 px | Matches the board; cards under 640 px; no horizontal page scroll                                                | manual (screenshots)                   | ⬜  | ⬜      |
| TC-PAY-447-12 | Sidebar entry                  | Low      | Signed in                    | Open `/payments`                                                                | "Payments" is listed under "Money" and is highlighted                                                           | `nav.test.ts`                          | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

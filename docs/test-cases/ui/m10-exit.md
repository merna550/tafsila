# Test cases — M10 exit: a workshop week

| Field        | Value                          |
| ------------ | ------------------------------ |
| Issue        | #456                           |
| SRS          | FR-WS-01 to FR-WS-25, FR-WS-30 |
| Area         | ui                             |
| Last updated | 2026-12-22 (by PR for #456)    |

## Test data

Staging, account `week@tafsila.test` / `Test1234!` (seeded, Pro, see `docs/backend/seed-data.md`, "Workshop week (#456)"). Its request link is `/w/week-workshop`. The seeded order "Week abaya" has a linked pattern and is at the fitting stage.
The public request link is off in production (ADR-441), so this case runs on staging only. Open `/home` by its URL after signing in (the login landing is a known follow-up).

Write down first (before step 1): Home "Collected this month" and "Owed by clients", Payments "Collected" and "Owed by clients", and the last number in Reports, "Previous reports".

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                                  | Priority | Preconditions                         | Steps                                                                                                                                                                                    | Expected result                                                                                                                                                                      | Automated by                                   | dev | staging |
| ------------- | -------------------------------------- | -------- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------- | --- | ------- |
| TC-M10-456-01 | Request from the link                  | High     | Signed out                            | Open `/w/week-workshop`; fill name (new, e.g. "Hana Test"), mobile, "What do you need?"; press Send                                                                                      | "Sent" screen; no sign-in asked                                                                                                                                                      | `e2e/m10-exit.spec.ts`                         | ⬜  | ⬜      |
| TC-M10-456-02 | Accept and price                       | High     | Signed in as `week@`; request from 01 | Orders; banner "Review"; Accept on the card; price 3200, leave the deposit empty; Enter                                                                                                  | The order opens at "Waiting for deposit" with the client's name                                                                                                                      | `e2e/m10-exit.spec.ts`                         | ⬜  | ⬜      |
| TC-M10-456-03 | Client approves                        | High     | Order from 02                         | Order, Approval, "Send the link", copy the link; open it in a private window; "I have a note", write, send; Approve                                                                      | Page says "Approved"; back on the workshop screen the status chip says Approved and the timeline lists sent, opened, note, approved                                                  | `e2e/m10-exit.spec.ts`                         | ⬜  | ⬜      |
| TC-M10-456-04 | Deposit by InstaPay                    | High     | Order from 02                         | Order, "Record a payment", amount 800, method InstaPay, Record; repeat with "Send the client a receipt on WhatsApp" checked on a second small payment only if you want to see the dialog | Remaining is 2400; the payment row says InstaPay; the receipt option opens the WhatsApp dialog with a link (nothing is sent)                                                         | `e2e/m10-exit.spec.ts` (without the receipt)   | ⬜  | ⬜      |
| TC-M10-456-05 | Fitting correction makes a new version | High     | Seeded order "Week abaya"             | Open it, "Fitting corrections"; add waist, press minus four times (-2 cm); "Apply to pattern"                                                                                            | Toast "the pattern is now version N" (N is 2 on a fresh seed); the order's pattern card opens that version in the editor                                                             | `e2e/m10-exit.spec.ts`                         | ⬜  | ⬜      |
| TC-M10-456-06 | Delivery                               | High     | Order from 02                         | "Move to another stage", Delivered, Move                                                                                                                                                 | The track shows a date under Delivered                                                                                                                                               | `e2e/m10-exit.spec.ts`                         | ⬜  | ⬜      |
| TC-M10-456-07 | Final payment                          | High     | Order delivered, 2400 owed            | Payments, "Record a payment"; choose the order; "Full remaining"; Record                                                                                                                 | Dialog says "The order will be fully paid"; the order shows remaining 0                                                                                                              | `e2e/m10-exit.spec.ts`                         | ⬜  | ⬜      |
| TC-M10-456-08 | Statement printed                      | High     | Order paid                            | Reports, client statement for the new client, Preview, then "Print or save as PDF"                                                                                                       | Totals: paid 3200, remaining 0; the print page shows the next number (`YYYY/00N`, one after the last you wrote down) and the browser print dialog opens; no app sidebar on the sheet | `e2e/m10-exit.spec.ts` (number and print call) | ⬜  | ⬜      |
| TC-M10-456-09 | Statement sent                         | High     | Case 08 done                          | Reports, same client, "Send on WhatsApp"                                                                                                                                                 | WhatsApp opens with the statement text and the number after the printed one; "Previous reports" lists both                                                                           | `e2e/m10-exit.spec.ts` (link only)             | ⬜  | ⬜      |
| TC-M10-456-10 | Home numbers                           | High     | Cases 01-09 done                      | Open `/home`                                                                                                                                                                             | "Collected this month" is 3200 more than you wrote down; "Owed by clients" is what you wrote down (the new order is paid)                                                            | `e2e/m10-exit.spec.ts`                         | ⬜  | ⬜      |
| TC-M10-456-11 | Payments numbers                       | High     | Cases 01-09 done                      | Open Payments, period "This month"                                                                                                                                                       | "Collected" is 3200 more than you wrote down, "Owed by clients" is unchanged; the order's two payments (InstaPay, then the final one) are in the table                               | `e2e/m10-exit.spec.ts`                         | ⬜  | ⬜      |
| TC-M10-456-12 | Arabic RTL and phone width             | Medium   | Cases above                           | Repeat 01 to 11 once in Arabic (RTL) and look at each screen at 390 px                                                                                                                   | Text and numbers read right to left; money is in Arabic digits or Latin digits consistently; no horizontal page scroll; every button reachable                                       | manual (screenshots in `screenshots/456/`)     | ⬜  | ⬜      |

Every case above is checked on the real API by the e2e journey, except 12 and the receipt dialog of 04, which are by eye.

## Expected numbers (fresh seed, before the journey)

| Place                                              | Value                                                                                     |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Home "Collected this month" / Payments "Collected" | 2500 EGP (1000 InstaPay deposit and 1500 cash, both in the month the seed ran)            |
| Home "Owed by clients" / Payments "Owed"           | 2000 EGP (Week abaya)                                                                     |
| Open orders                                        | 1                                                                                         |
| Late                                               | 0                                                                                         |
| After the journey                                  | collected 5700 (+3200), owed 2000 (unchanged), open orders 1 (the new order is delivered) |
| First statement number                             | `YYYY/001` on a fresh seed                                                                |

A seed that was run in an earlier month shows different month cards: always compare against what you wrote down.

## Out of scope for this exit

Team steps (a cutter's view): the team is post-launch (ADR-442, #451, #455). Live Paymob payment (#383). Sending WhatsApp messages: the app only opens a link.

## Known follow-ups

| Follow-up                                              | Where             | Effect on the case                                                        |
| ------------------------------------------------------ | ----------------- | ------------------------------------------------------------------------- |
| A4 visual snapshot of the printed report               | #454              | Print is checked by eye and by the e2e call count only                    |
| A measurement set made from the request's measurements | #450              | After accept the order has no set; the fitting step uses the seeded order |
| Login landing `/home` vs `/dashboard`                  | #448              | The case opens `/home` by URL after signing in                            |
| Money gating on `/order-payments*`                     | team (#442, #455) | Not testable until a non-owner role exists                                |
| `pricePiastres` naming                                 | ADR-442           | Seed and e2e use the current field names                                  |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

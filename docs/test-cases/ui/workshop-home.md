# Test cases — Workshop home

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #448                        |
| SRS          | FR-WS-10                    |
| Area         | ui                          |
| Last updated | 2026-12-18 (by PR for #448) |

## Test data

A fresh account (the e2e imports a client and creates one late order: 800 paid of 3200, due 2020-01-01). Screenshots: `screenshots/448/`.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                          | Priority | Preconditions              | Steps                                                                        | Expected result                                                                                    | Automated by                                         | dev | staging |
| ------------ | ------------------------------ | -------- | -------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | --- | ------- |
| TC-WS-448-01 | Numbers equal the payments API | High     | Orders with payments       | Open Home; call `/api/order-payments/summary` and `/outstanding`             | Owed, late count, six months and late days equal the API                                           | `packages/api/src/routes/workshop-home.test.ts`, e2e | ⬜  | ⬜      |
| TC-WS-448-02 | Change against last month      | High     | Payments in 2 months       | Compare this month with last month                                           | Up or down percent, "same", or "nothing collected last month" when last month is 0                 | `home-view.test.ts`, component test                  | ⬜  | ⬜      |
| TC-WS-448-03 | Stage bar                      | High     | Orders in stages           | Look at "Where the orders are now"                                           | Segments use the order colours; every stage lists its count; counts add up to open orders          | component test, e2e                                  | ⬜  | ⬜      |
| TC-WS-448-04 | Today's appointments (Cairo)   | High     | Appointment at 00:30       | Set an appointment at 00:30 Cairo, open Home on that day and the day before  | It shows only on its Cairo day, with the time in Cairo                                             | route test (midnight edge)                           | ⬜  | ⬜      |
| TC-WS-448-05 | Late payment and reminder      | High     | A late order, client phone | Press "Remind about payment" on the late row                                 | The WhatsApp dialog opens with the remaining amount                                                | `e2e/workshop-home.spec.ts`                          | ⬜  | ⬜      |
| TC-WS-448-06 | New workshop                   | High     | Fresh account              | Open Home                                                                    | Zeros, "no appointments", an empty chart with a hint, "no late payments" and a first-order hint    | `e2e/workshop-home.spec.ts`                          | ⬜  | ⬜      |
| TC-WS-448-07 | Chart in RTL and LTR           | Medium   | Payments in 6 months       | Open the chart in ar and en; use a screen reader                             | Oldest month at the start side; each bar has a value; the reader gets the text and the table       | component test, manual                               | ⬜  | ⬜      |
| TC-WS-448-08 | Mobile 390 px                  | Medium   | Data                       | Open Home at 390 px                                                          | Cards in one column; late rows stacked; no horizontal page scroll                                  | manual (screenshots)                                 | ⬜  | ⬜      |
| TC-WS-448-09 | Search                         | Medium   | An order "Evening dress"   | Type "Evening" in the search and press Enter                                 | The orders list opens with "Evening" in its search box and only matching orders                    | `e2e/workshop-home.spec.ts`, component test          | ⬜  | ⬜      |
| TC-WS-448-10 | Sidebar entry                  | Medium   | Signed in                  | Open `/home`                                                                 | "Home" is the first sidebar entry and is marked as the current page                                | `e2e/workshop-home.spec.ts`, `nav.test.ts`           | ⬜  | ⬜      |
| TC-WS-448-11 | Another workshop's data        | High     | Two accounts               | `GET /api/workshop/home` as each; without a token                            | Only own numbers; 401 without a token                                                              | `packages/api/src/routes/workshop-home.test.ts`      | ⬜  | ⬜      |
| TC-UI-503-01 | Sign-in lands on Home          | High     | Confirmed account          | Sign in (email, Google, after reset password); skip phone step after sign-up | The URL is `/home` (`/en/home`); after sign-up the welcome toast and the phone notice show on Home | `e2e/auth.spec.ts`, `e2e/verify-phone.spec.ts`       | ⬜  | ⬜      |
| TC-UI-503-02 | Old dashboard link             | Medium   | Signed in and signed out   | Open `/dashboard` and `/en/dashboard`                                        | Signed in: lands on `/home`. Signed out: sign-in with `next=/home`                                 | `e2e/guard.spec.ts`                                  | ⬜  | ⬜      |

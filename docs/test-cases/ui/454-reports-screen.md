# Test cases — Reports screen and A4 print

| Field        | Value                   |
| ------------ | ----------------------- |
| Issue        | #454                    |
| SRS          | FR-WS-12, FR-WS-13      |
| Area         | ui                      |
| Last updated | 2026-12-22 (by this PR) |

## Test data

A client with an order of 3,200 and a payment of 1,600 (the e2e creates them). The print spec mocks the API on `/dev/workshop/reports` and `/dev/workshop/reports/print`.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                          | Priority | Preconditions            | Steps                                                           | Expected result                                                                                             | Automated by                                                    | dev | staging |
| ------------ | ------------------------------ | -------- | ------------------------ | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- | --- | ------- |
| TC-UI-454-01 | Pick kind and client           | High     | A client                 | Open Reports; choose a kind; pick the client with the keyboard. | Client kinds ask for a client; income does not; buttons stay disabled until the form is valid.              | `e2e/reports.spec.ts`, `components/reports-components.test.tsx` | ⬜  | ⬜      |
| TC-UI-454-02 | Presets and date limits        | High     | —                        | Press each preset; type a period over 366 days or reversed.     | Days follow the preset; a message names the problem; buttons disabled.                                      | `model/periods.test.ts`                                         | ⬜  | ⬜      |
| TC-UI-454-03 | Include checkboxes             | Medium   | Statement preview        | Switch "Orders" off.                                            | The orders table is gone, the rest stays.                                                                   | `e2e/reports.spec.ts`                                           | ⬜  | ⬜      |
| TC-UI-454-04 | Preview takes no number        | High     | —                        | Pick a client.                                                  | The sheet appears beside the form at once and shows "Preview, not issued yet"; previous reports stay empty. | `e2e/reports.spec.ts`                                           | ⬜  | ⬜      |
| TC-UI-454-05 | Print issues a numbered report | High     | Valid form               | Press "Print or save as PDF".                                   | Number `YYYY/001`; the print page has header, client box, both tables, footer; print dialog opens.          | `e2e/reports.spec.ts`, `e2e/reports-print.spec.ts`              | ⬜  | ⬜      |
| TC-UI-454-06 | Same in English and Arabic RTL | Medium   | —                        | Print in both languages.                                        | Tables and totals mirror correctly; digits are Western.                                                     | `docs/test-cases/ui/screenshots/454`                            | ⬜  | ⬜      |
| TC-UI-454-07 | WhatsApp                       | High     | Valid form               | Press "Send on WhatsApp".                                       | Number `/002`; WhatsApp opens with the report text.                                                         | `e2e/reports.spec.ts`, `model/report-message.test.ts`           | ⬜  | ⬜      |
| TC-UI-454-08 | Previous reports               | Medium   | Two issued reports       | Open a row of the list.                                         | The print page of that report opens with its number.                                                        | `e2e/reports.spec.ts`                                           | ⬜  | ⬜      |
| TC-UI-454-09 | No `money` permission          | High     | A member without `money` | Preview a statement.                                            | The forbidden message shows; the money kinds hide; the measurement card still works.                        | manual only                                                     | ⬜  | ⬜      |
| TC-UI-454-10 | Client page shortcut           | Medium   | A client                 | Press "Period report" on her page.                              | Reports opens with the statement and her chosen.                                                            | `e2e/reports.spec.ts`                                           | ⬜  | ⬜      |
| TC-UI-454-11 | Phone layout and long report   | Medium   | —                        | View at 390 px; print a 60-row statement.                       | No sideways scroll; the statement runs over pages, heading repeats, rows are not split.                     | `e2e/reports.spec.ts`, `e2e/reports-print.spec.ts`              | ⬜  | ⬜      |

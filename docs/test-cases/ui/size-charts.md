# Test cases — Size charts screens

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #435                        |
| SRS          | FR-WS-14, FR-WS-15          |
| Area         | ui                          |
| Last updated | 2026-12-16 (by PR for #435) |

## Test data

A fresh account (the e2e signs one up). The standard chart comes with the database. Screenshots: `screenshots/435/`.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                          | Priority | Preconditions | Steps                                                                     | Expected result                                                                           | Automated by                                    | dev | staging |
| ------------- | ------------------------------ | -------- | ------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------- | --- | ------- |
| TC-SZC-435-01 | Create from the standard chart | High     | Signed in     | Open "Size charts", New chart, name it, keep "the standard chart", Create | The new chart is chosen and shown as a table with the base size marked                    | `e2e/size-charts.spec.ts`                       | ⬜  | ⬜      |
| TC-SZC-435-02 | Edit a cell                    | High     | A chart       | Change the waist of L to 80 and leave the box                             | The value is kept after a reload and the cell is marked as edited by hand                 | `e2e/size-charts.spec.ts`, `chart-grid.test.ts` | ⬜  | ⬜      |
| TC-SZC-435-03 | Inline errors                  | High     | A chart       | Type "abc" in a cell; type a value the engine refuses                     | A message under the table names the measurement (or the size and the rule), box is red    | `e2e/size-charts.spec.ts`, component test       | ⬜  | ⬜      |
| TC-SZC-435-04 | Auto-grade                     | High     | A chart       | Open "Auto-grade from M", enter a step for bust, Apply                    | The other sizes change by the step; hand-edited cells keep their value                    | `e2e/size-charts.spec.ts`, `chart-grid.test.ts` | ⬜  | ⬜      |
| TC-SZC-435-05 | Export                         | Medium   | A chart       | Press "Export Excel"                                                      | A CSV downloads with the sizes as columns, in centimetres, and opens in Excel with Arabic | `e2e/size-charts.spec.ts`                       | ⬜  | ⬜      |
| TC-SZC-435-06 | Standard chart is read only    | Medium   | Signed in     | Choose "The standard chart from Tafsila"                                  | No input boxes, "Copy and edit" opens the new-chart dialog                                | component test                                  | ⬜  | ⬜      |
| TC-SZC-435-07 | RTL and mobile layout          | Medium   | A chart       | Open the page, both dialogs and an error in ar and en at 1280 and 390 px  | Matches the boards; the table scrolls inside its card, no page scroll                     | manual (screenshots)                            | ⬜  | ⬜      |

# Test cases - Ready size from a chart (API and drawer)

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #443                        |
| SRS          | FR-WS-07, FR-MEAS-05        |
| Area         | api, ui                     |
| Last updated | 2026-12-16 (by PR for #443) |

## Test data

Seed account `pro@tafsila.test` with its chart "عبايات المصنع" (numbers 50-58, see `docs/backend/seed-data.md`), or any workshop chart you create in "Size charts".

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                               | Priority | Preconditions     | Steps                                                                                         | Expected result                                                                                                 | Automated by                                                             | dev | staging |
| ------------- | ----------------------------------- | -------- | ----------------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | --- | ------- |
| TC-ORD-443-01 | Row copied, label by chart and size | High     | A chart           | POST /measurements/from-chart with size M and no overrides                                    | 201; the values equal the chart row; label "<chart> · M"; `sizeLabel` M                                         | `routes/measurements-from-chart.test.ts`                                 | ⬜  | ⬜      |
| TC-ORD-443-02 | One override applied                | High     | A chart           | Same with `overrides: { waistToFloor: 1100 }`                                                 | The set equals the row with that value only changed                                                             | `routes/measurements-from-chart.test.ts`                                 | ⬜  | ⬜      |
| TC-ORD-443-03 | Rule error                          | High     | A chart           | Override `waistToKnee: 1300`                                                                  | 422 `MEASUREMENTS_INVALID` naming `waistToKnee`; no set saved; the drawer shows it under the field              | `routes/measurements-from-chart.test.ts`, `e2e/order-from-chart.spec.ts` | ⬜  | ⬜      |
| TC-ORD-443-04 | More than one override              | Medium   | A chart           | Override two measurements                                                                     | 422 `VALIDATION_FAILED`                                                                                         | `routes/measurements-from-chart.test.ts`                                 | ⬜  | ⬜      |
| TC-ORD-443-05 | Other workshop and unknown size     | High     | Two workshops     | User B uses A's chart; user A asks for a size the chart lacks; client of another user         | 404 each time                                                                                                   | `routes/measurements-from-chart.test.ts`                                 | ⬜  | ⬜      |
| TC-ORD-443-06 | Drawer: order from a chart size     | High     | Client, one chart | New order, pick the client, "ready size from a chart", chart, size, change the length, create | The order opens; its measurements are "<chart> · <size>" with the changed length; the set is on the client page | `e2e/order-from-chart.spec.ts`                                           | ⬜  | ⬜      |
| TC-ORD-443-07 | Drawer in Arabic and on a phone     | Medium   | Same              | Open the drawer in ar and at 390 px                                                           | Option cards, pickers and the override box fit, right to left, no horizontal scroll                             | `docs/test-cases/ui/screenshots/443/`                                    | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

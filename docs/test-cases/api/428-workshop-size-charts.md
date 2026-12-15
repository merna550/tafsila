# Test cases - Workshop size charts and auto-grade API

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #428                        |
| SRS          | FR-WS-14, FR-WS-15          |
| Area         | api                         |
| Last updated | 2026-12-16 (by PR for #428) |

## Test data

Seed accounts from `supabase/seed.sql` (see `docs/backend/seed-data.md`): `pro@tafsila.test` owns the chart "عبايات المصنع" (numbers 50-58, base 54); `hobby@tafsila.test` has none.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                             | Priority | Preconditions   | Steps                                                         | Expected result                                                  | Automated by                          | dev | staging |
| ------------- | --------------------------------- | -------- | --------------- | ------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------- | --- | ------- |
| TC-API-428-01 | Create from the standard chart    | High     | Postman, `pro@` | POST /size-charts with `from.kind = standard`                 | 201, 5 sizes S to XXL, base M                                    | `routes/size-charts-workshop.test.ts` | ⬜  | ⬜      |
| TC-API-428-02 | Export opens in Excel with Arabic | High     | Chart "عبايات"  | GET /size-charts/{id}/export, open the file in Excel          | Arabic name and numbers readable, columns in size order          | `routes/size-charts-workshop.test.ts` | ⬜  | ⬜      |
| TC-API-428-03 | Import the exported file          | High     | File from 02    | POST /size-charts with `from.kind = csv` and the file text    | Same sizes, same order                                           | `routes/size-charts-workshop.test.ts` | ⬜  | ⬜      |
| TC-API-428-04 | Grading keeps a hand-edited cell  | High     | Chart of `pro@` | PUT one cell of size L, POST /grade with `apply: true`        | Other cells graded from the base, the edited cell unchanged      | `routes/size-charts-workshop.test.ts` | ⬜  | ⬜      |
| TC-API-428-05 | Edit the standard chart           | High     | `pro@`          | PUT, DELETE or grade with apply on the standard chart's id    | 403 `FORBIDDEN`; a preview grade is 200                          | `routes/size-charts-workshop.test.ts` | ⬜  | ⬜      |
| TC-API-428-06 | Another workshop's chart          | High     | `hobby@` token  | GET /size-charts/{pro chart id}                               | 404, and the chart is not in the hobby list                      | `routes/size-charts-workshop.test.ts` | ⬜  | ⬜      |
| TC-API-428-07 | Unreadable CSV                    | Medium   | `pro@`          | POST /size-charts with a file missing rows or with a bad cell | 422 `SIZE_CHART_CSV_INVALID`, `details.problems` names the lines | `routes/size-charts-workshop.test.ts` | ⬜  | ⬜      |
| TC-API-428-08 | Impossible values                 | Medium   | `pro@`          | PUT a size with high bust above bust                          | 422 `SIZE_CHART_INVALID` naming the size                         | `routes/size-charts-workshop.test.ts` | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

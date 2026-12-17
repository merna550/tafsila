# Test cases — Reports API

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #449                        |
| SRS          | FR-WS-12                    |
| Area         | api                         |
| Last updated | 2026-12-17 (by PR for #449) |

## Test data

Use the seeded pro workshop (`pro@tafsila.test`, see `docs/backend/seed-data.md`): Client 1 has orders with payments, and the seed holds one issued report `2026/001`.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                                   | Priority | Preconditions                       | Steps                                                                                       | Expected result                                                                     | Automated by                                        | dev | staging |
| ------------- | --------------------------------------- | -------- | ----------------------------------- | ------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------- | --- | ------- |
| TC-API-449-01 | Client statement totals match payments  | High     | Pro user, Client 1 with paid orders | POST /api/reports/preview `client_statement` for the period; compare with the payments page | Payments and totals equal the live payments of the period; remaining = price - paid | `routes/reports.test.ts`                            | ⬜  | ⬜      |
| TC-API-449-02 | Measurement card has the newest set     | High     | Client with two sets                | POST preview `measurement_card`                                                             | The newest set is returned; the period is ignored                                   | `routes/reports.test.ts`                            | ⬜  | ⬜      |
| TC-API-449-03 | Income by method and month              | High     | Payments in two methods             | POST preview `workshop_income`                                                              | Percents add up to 100; months cover the period                                     | `routes/reports.test.ts`, `domain/reports.test.ts`  | ⬜  | ⬜      |
| TC-API-449-04 | Numbers are sequential across sessions  | High     | Two sessions of one workshop        | Issue reports in both, also at the same time                                                | `2026/002`, `2026/003`, ... each once, no gap; another workshop starts at 001       | `adapters/supabase/reports.db.test.ts`              | ⬜  | ⬜      |
| TC-API-449-05 | Another workshop's client is 404        | High     | Two workshops                       | Preview and issue with the other workshop's client id                                       | 404 `NOT_FOUND`; no number is taken                                                 | `routes/reports.test.ts`                            | ⬜  | ⬜      |
| TC-API-449-06 | No `money` permission is 403            | High     | Caller without `money`              | Preview a statement and an income report, then a measurement card                           | 403 `FORBIDDEN` for the first two; the card works                                   | `routes/reports.test.ts`                            | ⬜  | ⬜      |
| TC-API-449-07 | Reopening shows new totals, same number | Medium   | An issued statement                 | Record a payment in its period; GET /api/reports/:id                                        | New totals; the same number, period and options                                     | `routes/reports.test.ts`                            | ⬜  | ⬜      |
| TC-API-449-08 | `team_production` is refused            | Medium   | -                                   | POST preview with `kind: team_production`                                                   | 400 `VALIDATION_FAILED`                                                             | `routes/reports.test.ts`, Postman ERR               | ⬜  | ⬜      |
| TC-API-449-09 | Log is immutable and tenant safe        | High     | Local Supabase                      | Run `pnpm db:test`                                                                          | Update, delete and cross-workshop writes are refused                                | `supabase/tests/database/workshop-reports.test.sql` | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

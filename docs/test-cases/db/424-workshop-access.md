# Test cases — workshop access helper

| Field        | Value                          |
| ------------ | ------------------------------ |
| Issue        | #424                           |
| SRS          | FR-WS-28 (preparation), NFR-05 |
| Area         | db                             |
| Last updated | 2026-12-15 (by PR for #424)    |

## Test data

| Name | Value                                                               |
| ---- | ------------------------------------------------------------------- |
| User | pro user from `docs/backend/seed-data.md` (owns clients and orders) |
| User | hobby user (another workshop)                                       |

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                      | Priority | Preconditions | Steps                                                                     | Expected result                                                         | Automated by                                       | dev | staging |
| ------------ | -------------------------- | -------- | ------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------- | --- | ------- |
| TC-DB-424-01 | Same rows as before        | High     | After reset   | 1. Sign in as the pro user 2. Open clients and orders                     | The same rows as before the migration                                   | `supabase/tests/database/workshop-access.test.sql` | ⬜  | ⬜      |
| TC-DB-424-02 | Other workshop is hidden   | High     | After reset   | 1. Call `GET /api/orders/<pro order id>` with the hobby user's token      | 404                                                                     | `packages/api/src/routes/orders.test.ts`           | ⬜  | ⬜      |
| TC-DB-424-03 | Query uses the owner index | Medium   | psql on local | 1. `set role authenticated` and claims 2. `explain select * from clients` | An init plan and an index or bitmap scan on `owner_id`, no per-row call | manual only                                        | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

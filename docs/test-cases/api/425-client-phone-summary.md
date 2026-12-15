# Test cases - Client phone, summary and filters API

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #425                        |
| SRS          | FR-WS-01, FR-WS-02          |
| Area         | api                         |
| Last updated | 2026-12-15 (by PR for #425) |

## Test data

Seed accounts from `supabase/seed.sql` (see `docs/backend/seed-data.md`): `pro@tafsila.test` has five clients with test phones `+2010000000xx`, areas and tags; Client 5 has a set dated 200 days ago.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                                 | Priority | Preconditions         | Steps                                                    | Expected result                                  | Automated by                      | dev | staging |
| ------------- | ------------------------------------- | -------- | --------------------- | -------------------------------------------------------- | ------------------------------------------------ | --------------------------------- | --- | ------- |
| TC-API-425-01 | Create with an Arabic-digit phone     | High     | Postman, `trial@`     | POST /clients with phone `٠١٠٠٠٠٠٠٠٩٣`                   | 201, phone stored as `+201000000093`             | `routes/clients-workshop.test.ts` | ⬜  | ⬜      |
| TC-API-425-02 | Duplicate phone                       | High     | Client with the phone | POST another client with the same number in another form | 409 `CLIENT_PHONE_TAKEN` with the Arabic message | `routes/clients-workshop.test.ts` | ⬜  | ⬜      |
| TC-API-425-03 | Search by the last 6 digits           | High     | `pro@`                | GET /clients?q=000011                                    | Client 1 is returned                             | `routes/clients-workshop.test.ts` | ⬜  | ⬜      |
| TC-API-425-04 | Filter owes                           | High     | `pro@`                | GET /clients?filter=owes                                 | Only clients with unpaid seed orders             | `repositories.db.test.ts`         | ⬜  | ⬜      |
| TC-API-425-05 | Filter old_measurements               | Medium   | `pro@`                | GET /clients?filter=old_measurements                     | Client 5 (set 200 days old) is returned          | `repositories.db.test.ts`         | ⬜  | ⬜      |
| TC-API-425-06 | Another user cannot read a pro client | High     | `hobby@` token        | GET /clients/{pro client id}                             | 404                                              | `routes/clients-workshop.test.ts` | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

# Test cases - Incoming requests API

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #450                        |
| SRS          | FR-WS-19                    |
| Area         | api                         |
| Last updated | 2026-12-18 (by PR for #450) |

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail

| ID            | Title                                   | Priority | Steps                                                   | Expected result                                                 | Automated by                                    | dev | staging |
| ------------- | --------------------------------------- | -------- | ------------------------------------------------------- | --------------------------------------------------------------- | ----------------------------------------------- | --- | ------- |
| TC-REQ-450-A1 | List newest first with signed photos    | High     | `GET /api/requests?status=all`                          | Newest first, `newCount` counts new unexpired, no storage paths | `routes/incoming-requests.test.ts`              | ⬜  | ⬜      |
| TC-REQ-450-A2 | Accept creates one client and one order | High     | `POST /api/requests/{id}/accept` with price and deposit | 200, order at waiting_deposit, one payment, photos copied       | `routes/incoming-requests.test.ts`              | ⬜  | ⬜      |
| TC-REQ-450-A3 | Accept twice                            | High     | Repeat the accept                                       | 409 `REQUEST_ALREADY_HANDLED`                                   | route test, `incoming-requests-accept.test.sql` | ⬜  | ⬜      |
| TC-REQ-450-A4 | Deposit above price, unknown field      | Medium   | Send `depositPaidPiastres` > price, or `ownerId`        | 400                                                             | `routes/incoming-requests.test.ts`              | ⬜  | ⬜      |
| TC-REQ-450-A5 | Permissions                             | High     | No token; another owner's id                            | 401; 404                                                        | `routes/incoming-requests.test.ts`              | ⬜  | ⬜      |
| TC-REQ-450-A6 | Decline                                 | Medium   | `POST /api/requests/{id}/decline` twice                 | 204 then 409; photos kept                                       | `routes/incoming-requests.test.ts`              | ⬜  | ⬜      |
| TC-REQ-450-A7 | Photo copy fails                        | Medium   | Remove one source object, accept                        | Order kept, `photosCopied: false`                               | `routes/incoming-requests.test.ts`              | ⬜  | ⬜      |

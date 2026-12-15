# Test cases — Order API

| Field        | Value                             |
| ------------ | --------------------------------- |
| Issue        | #417                              |
| SRS          | FR-ORD-01..05, FR-WS-05, FR-WS-06 |
| Area         | api                               |
| Last updated | 2026-12-12 (by PR for #417)       |

## Test data

Use the seeded accounts from `supabase/seed.sql` (see `docs/backend/seed-data.md`).

| Name | Value                                               |
| ---- | --------------------------------------------------- |
| User | `trial@tafsila.test` / `Test1234!` (3 free credits) |

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                          | Priority | Preconditions       | Steps                                            | Expected result                                  | Automated by                                  | dev | staging |
| ------------- | ------------------------------ | -------- | ------------------- | ------------------------------------------------ | ------------------------------------------------ | --------------------------------------------- | --- | ------- |
| TC-API-417-01 | Create an order                | High     | Logged in           | POST /api/orders for own client                  | 201, stage waiting_deposit, client name shown    | `routes/orders.test.ts`                       | ⬜  | ⬜      |
| TC-API-417-02 | No token                       | High     | Logged in           | GET /api/orders without a token                  | 401 UNAUTHENTICATED                              | `routes/orders.test.ts`                       | ⬜  | ⬜      |
| TC-API-417-03 | Another user's client          | High     | Logged in           | POST an order with a client of user B            | 404 NOT_FOUND                                    | `routes/orders.test.ts`                       | ⬜  | ⬜      |
| TC-API-417-04 | Paid above price               | High     | Logged in           | POST with paid 200 and price 100                 | 422 ORDER_PAID_TOO_HIGH                          | `routes/orders.test.ts`                       | ⬜  | ⬜      |
| TC-API-417-05 | Record a payment               | High     | Logged in           | PATCH paidPiastres, then above price             | 200 then 422                                     | `routes/orders.test.ts`                       | ⬜  | ⬜      |
| TC-API-417-06 | Change stage                   | High     | Logged in           | POST stage sewing, then measuring                | 200 each, any direction                          | `routes/orders.test.ts`                       | ⬜  | ⬜      |
| TC-API-417-07 | Unknown stage                  | High     | Logged in           | POST stage flying                                | 400 VALIDATION_FAILED                            | `routes/orders.test.ts`                       | ⬜  | ⬜      |
| TC-API-417-08 | List and filter                | High     | Logged in           | GET /api/orders?stage=ready as two users         | Only own orders of that stage                    | `routes/orders.test.ts`                       | ⬜  | ⬜      |
| TC-API-417-09 | Another user's order           | High     | Logged in           | GET, PATCH, stage and DELETE as user B           | 404 each                                         | `routes/orders.test.ts`                       | ⬜  | ⬜      |
| TC-API-417-10 | Delete order                   | High     | Logged in           | DELETE then GET                                  | 204 then 404                                     | `routes/orders.test.ts`                       | ⬜  | ⬜      |
| TC-API-417-11 | Client with orders             | High     | Logged in           | DELETE the client                                | 409 CLIENT_HAS_ORDERS                            | `routes/orders.test.ts`                       | ⬜  | ⬜      |
| TC-API-427-01 | New order gets the next number | High     | Logged in           | POST two orders                                  | Numbers differ by one, from 1001 per workshop    | `routes/orders-details.test.ts`               | ⬜  | ⬜      |
| TC-API-427-02 | Parallel creates               | High     | Two Postman runners | Run the create step at once                      | Different numbers                                | `adapters/supabase/orders-details.db.test.ts` | ⬜  | ⬜      |
| TC-API-427-03 | Stage change then events       | High     | Logged in           | POST stage sewing, GET /orders/{id}/events       | created then stage, oldest first, with the actor | `routes/orders-details.test.ts`               | ⬜  | ⬜      |
| TC-API-427-04 | Appointment day                | Medium   | `pro@`              | GET /orders?appointmentOn=tomorrow               | The two seeded orders, soonest first             | `adapters/supabase/orders-details.db.test.ts` | ⬜  | ⬜      |
| TC-API-427-05 | Link then delete the design    | High     | Logged in           | Link a version, DELETE the design, GET the order | Order exists, design and version links are null  | `adapters/supabase/orders-details.db.test.ts` | ⬜  | ⬜      |
| TC-API-427-06 | Another user reads events      | High     | `hobby@` token      | GET /orders/{pro order}/events                   | 404                                              | `routes/orders-details.test.ts`               | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

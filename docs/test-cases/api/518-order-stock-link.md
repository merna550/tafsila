# Test cases — Order stock link (API)

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #518                        |
| SRS          | FR-WS-05, FR-WS-23          |
| Area         | api                         |
| Last updated | 2026-12-27 (by PR for #518) |

## Test data

Two workshops (users A and B), each with a stock item. See `packages/api/src/routes/order-stock-link.test.ts`.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                                     | Priority | Preconditions                                  | Steps                                                             | Expected result                                                  | Automated by                                                      | dev | staging |
| ------------- | ----------------------------------------- | -------- | ---------------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------- | --- | ------- |
| TC-API-518-01 | Another workshop's item                   | High     | B has an item                                  | A sends it as `fabricItemId` on create, PATCH or a change request | 404 `STOCK_ITEM_NOT_FOUND`; the database also refuses it (pgTAP) | `order-stock-link.test.ts`, `order-stock-items.test.sql`          | ⬜  | ⬜      |
| TC-API-518-02 | Wrong kind                                | High     | A lining item                                  | Send it as `fabricItemId`                                         | 400                                                              | `order-stock-link.test.ts`                                        | ⬜  | ⬜      |
| TC-API-518-03 | Link cleared on note change               | High     | Order linked to an item                        | PATCH `fabricNote` without an id; PATCH `fabricNote: null`        | `fabricItemId` is null                                           | `order-stock-link.test.ts`, `order-stock-link.test.ts` (domain)   | ⬜  | ⬜      |
| TC-API-518-04 | Archived item                             | Medium   | An archived item                               | Link it newly; edit an order already linked to it                 | New link 409 `STOCK_ITEM_ARCHIVED`; unchanged link saves         | `order-stock-link.test.ts`                                        | ⬜  | ⬜      |
| TC-API-518-05 | Id without its note                       | Medium   | Any                                            | POST with `fabricItemId` only                                     | 400                                                              | `order.test.ts` (schemas)                                         | ⬜  | ⬜      |
| TC-API-518-06 | Pricing uses the linked item              | Medium   | Two colours of one fabric with different costs | Read the quote of an order linked to one                          | The line takes the linked item's cost                            | `order-stock-link.test.ts`                                        | ⬜  | ⬜      |
| TC-API-518-20 | Stock link locked after approval (fabric) | High     | Approved order linked to a fabric item         | PATCH only `fabricItemId` with another item or null               | 422 `CHANGE_REQUEST_REQUIRED`; the link is unchanged             | `order-change-requests.test.ts`, `change-request-guard.test.ts`   | ⬜  | ⬜      |
| TC-API-518-21 | Stock link locked after approval (lining) | High     | Approved order linked to a lining item         | PATCH only `liningItemId` with another item or null               | 422 `CHANGE_REQUEST_REQUIRED`                                    | `order-change-requests.test.ts`, `change-request-guard.test.ts`   | ⬜  | ⬜      |
| TC-API-518-22 | Same id on an approved order              | Medium   | Approved order linked to an item               | PATCH the same id with a free field                               | 200                                                              | `order-change-requests.test.ts`                                   | ⬜  | ⬜      |
| TC-API-518-23 | Change request with an unusable item      | Medium   | An archived or wrong-kind item                 | POST a change request with it                                     | Refused (API 409/400; the database raises 23503 under the lock)  | `order-stock-link.test.ts`, `order-change-request-stock.test.sql` | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

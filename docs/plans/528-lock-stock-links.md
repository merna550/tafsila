# Plan (#528) - Lock stock links on approved orders

Approved plan, kept from the issue comment (summary):

1. Add `fabricItemId` and `liningItemId` to `APPROVED_LOCKED_FIELDS`; the guard needs no code change.
2. Migration `20261228120000_change_request_stock_check.sql`: `private.create_order_change_request` checks owner, archived state and kind of each item under the order lock, raising `23503`.
3. No new API error code: the API already refuses a bad id before the function.
4. Tests: guard unit, API integration, pgTAP; test cases TC-API-518-20 to 23.

## Deviations

None. (The guard test file did not exist, so `change-request-guard.test.ts` is new; the pgTAP cases are in a new file `order-change-request-stock.test.sql`, as the plan allowed.)

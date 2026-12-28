# ADR-528 · 2026-12-28 · Lock stock links on approved orders

Status: decided (issue #528, follows #518). Cheap to reverse.

- `fabricItemId` and `liningItemId` join `APPROVED_LOCKED_FIELDS`: after approval a different id (or null) needs a change request, with the same `CHANGE_REQUEST_REQUIRED` error as a locked note. One list, one place.
- `private.create_order_change_request` re-checks each item under the order lock (owner, not archived, right kind) and raises `23503`. It has no API code of its own: the API refuses a bad id earlier (`STOCK_ITEM_NOT_FOUND`, `STOCK_ITEM_ARCHIVED`, 400), so the database check is only reached in a race or a direct call.
- Accepted: an approved order from before #518 has no link and can be linked only through a change request.

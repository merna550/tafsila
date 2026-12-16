# ADR-436 · 2026-12-18 · Order photos: private bucket, positional index, API-side file removal

**Context:** #436 lets a workshop keep up to 6 photos per order (the model, the finished piece) for later reuse by requests, approval and the portfolio (FR-ORD-06, FR-WS-17, FR-WS-19, FR-WS-20).

**Decision:**

- Photos live in the private bucket `order-photos` at `<owner id>/<order id>/<n>.<ext>`; their paths are in `orders.photo_paths` (at most 6, a check constraint). The browser scales to 1600 px, then uploads straight to storage with a signed URL; reads are signed for 5 minutes.
- The photo "index" in the API is the 0-based position in the list. Deleting one moves the rest up; file names come from a per-order counter (largest used + 1), so a name is never reused.
- Files are removed by the API through the Storage API (photo delete, order delete, account removal via `STORAGE_BUCKETS`), never by SQL, because Storage forbids deleting `storage.objects` rows from SQL. The order's files go first, so a storage failure can be repeated.
- Storage policies follow ADR-410 (`private.workshop_owner_ids('orders')`) and also require the first folder to be the order's owner. The API signs only paths inside `<owner>/<order>/`, so a hand-written path never leaks another user's file.
- Errors: `ORDER_PHOTO_LIMIT` (409) at the seventh photo, `ORDER_PHOTO_NOT_FOUND` (404) for an empty position; type and size reuse `PHOTO_TYPE_NOT_ALLOWED` and `PHOTO_TOO_LARGE`.

**Reason:** the same pattern as design photos (ADR-021), so no new storage concept; each point is cheap to change later.

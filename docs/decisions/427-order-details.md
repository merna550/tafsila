# ADR-427 · 2026-12-16 · Order details, numbers and stage history

**Context:** The workshop orders need a short number, the garment, notes, the next appointment, links to a pattern and measurements, and a history of stage changes (FR-WS-05, FR-WS-06, issue #427).
**Decision:**

1. The order number comes from a private per-workshop counter (`private.order_counters`) used by a `before insert` trigger. The row lock serialises parallel creates, the first number is 1001, and a deleted number is never reused. A number sent by the client is overwritten, and an update cannot change it. Existing orders are numbered by `created_at`.
2. The `created` and `stage` events are written by a `security definer` trigger on `orders`, not by API code, so every stage change is logged, including a direct PostgREST update. The actor is `auth.uid()` (null for the seed and the service role).
3. Users have no insert, update or delete grant on `order_events`; later kinds (payment, approval, fitting, message) are written by their own issues' definer functions.
4. `deliveredAt` is derived from the last `stage` event to `delivered` (only while the order is delivered), not stored.
5. Giving a `patternVersionId` takes the design from the version; a different `designId` in the same body is `VALIDATION_FAILED`. A measurement set must be the caller's and belong to the order's client or to no client.
6. The links are same-owner composite foreign keys with `ON DELETE SET NULL (column)` (PostgreSQL 15+), so deleting a design clears only the link and never `owner_id`.
7. `appointmentOn` is a Cairo calendar day and sorts the list by appointment time. `q` matches the title and the client's name, and the order number when it is digits (Arabic digits and a leading `#` accepted).
8. No new error codes: a foreign link is 404, a mismatch is 400.
   **Reason:** Numbers and history must never be skipped or forged, and only the database sees every write; a counter row beats `max(number) + 1`, which reuses numbers and races.
   **Alternatives:** `max + 1` in the service (races, reuses numbers); events written by the API (a direct update would skip them); a stored `delivered_at` column (can disagree with the history).

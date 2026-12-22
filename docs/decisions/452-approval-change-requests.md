# ADR-452 · 2026-12-22 · A change after approval is a transactional change request

**Context:** #452 builds the workshop's approval screen (FR-WS-20). The criterion "a change after approval needs a new approval" must hold in the API, not only in the UI.

**Decision:**

- `POST /api/orders/{id}/change-requests` `{ reason (1..300), changes: { pricePiastres?, dueDate?, fabricNote?, liningNote?, patternVersionId? } }` runs `private.create_order_change_request`: it locks the order, requires the live link to be `approved` (else `409 CHANGE_REQUEST_NOT_NEEDED`), applies the changes, writes one `change_request` event holding the reason and only the differences (price and day from/to, flags for fabric, lining, version), supersedes the approved link and makes the new one through `private.create_order_approval` (one writer of the snapshot and the hash). The new URL is returned once.
- `PATCH /api/orders/{id}` and "apply quote" refuse a change to one of those fields while the link is approved: `422 CHANGE_REQUEST_REQUIRED` (a value equal to the current one passes; title, notes, garment and appointment stay free).
- `GET /api/orders/{id}/approval` gives the workshop the state, times, the client's note and `drift`; never the token or its hash. It is read through the owner's rules (no security-definer function).
- `Order.approvalStatus` (live link, not superseded) comes from one subselect, so the board needs no call per card.
- `POST /api/orders/{id}/approval` answers `409 ORDER_ALREADY_APPROVED` while the live link is approved (also enforced inside `private.create_order_approval` under its row lock): a plain new link would void her approval. The change request supersedes the approved link first, then makes the new one. It re-checks under the lock that the price covers what was paid and that a linked version belongs to the order's owner and design.
- `patternVersionId` stays locked for PATCH. A fitting (`fit-corrections/apply`) legitimately moves `pattern_version_id` and `measurement_set_id` after approval, but it writes them through its own repository path and never through `updateOrder`, so it needs no exception; a test proves PATCH of the version still gets 422 while fit-apply works. The snapshot holds no version, so a fitting does not invalidate her approval.
- The workshop can never read a token again; the URL lives only in component memory right after it is made, never in the address bar, storage, analytics or logs. Lost link = make a new one.
- The "9 of 10 disagreements" banner of the board is not built: no documented source for the statistic.

**Reason:** the order never shows changed values under an old approval; the rule is enforced where the data changes.

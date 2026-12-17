# ADR-444 · 2026-12-21 · Client approval: a capability link, closed functions, one live link per order

**Context:** #444 lets a client agree to piece, fabric, measurements date, price and date from her phone before cutting, without an account (FR-WS-20, NFR-04, NFR-05). It is the second public path after #441 and the first one that changes an order.

**Decision:**

- The link is `/{locale}/a/{token}`. The token is 128 random bits (22 base64url characters); only its SHA-256 (hex) is stored in `order_approvals.token_hash`. Lookup is by hash, so no constant-time compare is needed. The token is shown once, in the URL returned to the workshop.
- A wrong, malformed, expired or superseded token, and public links being off, all answer one identical `404 NOT_FOUND`; the page says "link no longer valid" for any 404 and never calls the API for a text that cannot be a token.
- The table has no insert, update or delete grant for anyone and `token_hash` is not selectable by owners. Four `private` security definer functions (`create_order_approval`, `open_order_approval`, `approve_order_approval`, `add_order_approval_note`) do every change; execute is revoked from `public, anon, authenticated` and granted to `api_app, service_role`. They write the `approval_*` order events themselves (the kinds were already allowed since #427).
- The snapshot is built inside `create_order_approval` from the order row (title, garment, fabric, lining, measurements day, price, deposit, due date, first photo path), so the shape has one writer. The public response is a strict schema: the snapshot without the photo path, the workshop name and a 5 minute signed photo URL. Nothing else is readable.
- One live link per order (partial unique index). A new link supersedes the older one, which then looks like any wrong link. The link lives 30 days.
- Expiry is judged in SQL with the instant the API passes from the Clock port, never `now()`, so tests control time.
- Approve locks the approval row, is idempotent (approving again answers `approved`, writes nothing) and moves an order that is in `waiting_deposit` to `measuring` once (`update ... where stage = 'waiting_deposit'`); orders in any other stage keep their stage. A note moves a `sent` or `opened` link to `noted` (the last note wins, the event holds the approval id, never the text); approval after a note is allowed; a note after approval is ignored.
- Rate limit: one per-address limiter (30 per minute) shared by the three public routes, so attempts cannot be spread across them. Responses carry `Cache-Control: no-store`.
- The page is `noindex`, sends `Referrer-Policy: no-referrer` (`next.config.ts` for `/a/:token` and `/en/a/:token`), and `scrubEvent` masks `/a/<token>` and `/approvals/<token>` in URLs sent to Sentry.
- A failed database call is rewritten (`safeDbError`) so the token hash and the note never reach logs or Sentry; a photo that cannot be signed gives `photoUrl: null`, never a 500 (no retry storm).
- Public links are on in local, test and staging and off in production until the M8 legal pages: the same `REQUEST_LINK_PUBLIC_ENABLED` as the request page (ADR-441). Making a link (`POST /api/orders/{id}/approval`) is also 404 while it is off.

**Reason:** every step that matters (who may read, when it expires, that the stage moves once) is enforced in the database; the route only adapts. One switch keeps the production rollout simple.

**Accepted risks to fix BEFORE the switch is turned on in production:**

- The in-memory limiter is per instance (ADR-012): add a CDN rate limit in front of `/a/` and `/api/public/approvals/`.
- A link forwarded to someone else works for them: the token is the only credential (as in any capability link). The workshop can supersede it with a new link.
- Approval rows are removed only with their order (cascade); a retention job for old approvals is not built.
- The client's approval is not a legal signature; it records agreement to the spec, with timestamps in `order_events`.

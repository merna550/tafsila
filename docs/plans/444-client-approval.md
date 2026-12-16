# Plan — #444 Client approval: spec snapshot, link and the client's page

Copy of the approved plan comment on the issue.

**Security-sensitive public link: plan:opus; `security` subagent review required.**

**Approach.** Token-based approval, no account. Token = 128-bit random, only its SHA-256 stored; snapshot frozen at creation. Public API + public page `/{locale}/a/{token}` in the `(public)` route group introduced by #441.

**Files**

- `supabase/migrations/<ts>_order_approvals.sql`: `order_approvals` (fields per issue), unique partial index (one non-superseded approval per order), RLS select for `workshop_owner_ids('orders')`; state changes only through `private` security-definer functions executed only by `api_app`/`service_role`; event rows (`approval_sent/opened/noted/approved`) written by the functions; approve moves `waiting_deposit` to `measuring` exactly once, idempotent by status check under row lock.
- API: `POST /api/orders/:id/approval` (workshop; builds the snapshot, supersedes the older link; returns the URL and the WhatsApp text built with #426 templates (add template key `approvalLink` ar/en)), `GET /api/public/approvals/:token` (marks opened once; returns only the snapshot, the workshop name and a photo signed URL for 5 min), `POST .../approve`, `POST .../note {text <= 500}`. `ipRateLimit` on all public routes (30/min); wrong, expired or superseded all answer the same 404; the page shows "link no longer valid" for any 404.
- Service `services/order-approvals.ts`, port/adapter, schemas (`packages/schemas/src/order-approval.ts`, public response `.strict()`).
- Web page `features/client-approval/` + `app/[locale]/(public)/a/[token]/page.tsx` (ar default, mobile first, noindex): spec rows, photo, "approve, start cutting", "I have a note" form, caution line; states: loading, invalid, approved, thanks. The workshop-side button is #452 (out of scope).
- OpenAPI, Postman, seed, tutorial, SRS FR-WS-20, ADR-444, TCs, screenshots `.../444/`.

**Reuse.** `ipRateLimit`, public route pattern (#431/#441), `order_events` approach (#427/#434), WhatsApp templates (#426), photo signing (#436), `Clock`, crypto helper ports. Created: approvals table/functions/routes/page.

**Decisions (ADR-444).** Link lifetime 30 days; expiry checked in SQL with the clock value passed from the Clock port (not `now()`). A note does not change status away from `sent/opened` except to `noted`; approval after a note is allowed.

**Tests.** pgTAP (anon denied, functions closed to authenticated, one live approval per order, idempotent stage move, expired); API (wrong token 404, approve twice moves stage once, note stored and event, snapshot only); component and e2e on the public page with a mocked API. TC-APR-444-*.

**Risks.** Token in URL (referrer): `Referrer-Policy: no-referrer` on the page; logs must not record the path. Size M to L.

## Deviations

- **WhatsApp text not built by the API.** The `approvalLink` template already exists in the web messages (#426) and is rendered in the browser by `renderWhatsAppMessage`; the API has no locale or message catalogue, so building it there would duplicate the text. `POST /api/orders/{id}/approval` returns `{ url, expiresAt, status }`; the send screen (#452) renders the message.
- **`order_events` kind check not extended.** `approval_sent`, `approval_opened`, `approval_note` and `approval_approved` are already in the check since #427 (and in `ORDER_EVENT_KINDS`), so no migration for it; pgTAP proves the functions write them.
- **No "length note" in the snapshot.** An order has no length field; the snapshot holds the title, garment type, fabric, lining, the day the measurements were taken, price, deposit, due date and the first photo path (inside the table only, never sent as a path).
- **One public switch.** The approval page and API reuse `REQUEST_LINK_PUBLIC_ENABLED` (`isRequestLinkPublic`, off in production until the M8 legal pages) instead of a second flag; `POST /api/orders/{id}/approval` is also 404 when it is off, so no workshop sends a dead link.
- **The token is not validated by the path schema.** A malformed token gives the same 404 as a wrong one (a 400 would tell a prober the shape); the page never calls the API for a text that cannot be a token.
- **A note after approval is ignored** (answer 200 with `approved`, nothing stored, no event) instead of a new error code.
- **Log redaction** is done where URLs reach third parties: `scrubEvent` (Sentry, web and API) masks `/a/<token>` and `/approvals/<token>`; the API's own error log never writes paths.
- **Shared `safe-db-error.ts`** extracted from #441's repository, so both repositories rewrite driver errors the same way.

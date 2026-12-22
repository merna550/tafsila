## Plan: incoming requests review (#450)

Model: sonnet plan, sonnet build, size M. The plan shows no harder difficulty, so the labels stay as they are. `node scripts/needs-interactive.mjs` on all touched paths answers `no`. This is the first screen that shows content uploaded by the public, so it needs a security review before the PR (see "Security").

### Approach

A new owner-side half of FR-WS-19 on top of #441 (which only writes). Three owner API routes, one drawer on `/orders`, one sidebar badge. Accept is one database transaction in a new security-definer function, so "exactly one client, exactly one order, never twice" is enforced by the database and not only by the service.

Decisions (written by the build as `docs/decisions/450-incoming-requests-review.md`):

1. Accept runs in a private function `private.accept_incoming_request(p_owner, p_request, p_price, p_deposit, p_due)` (security definer, empty search_path, execute for `api_app` and `service_role` only). It locks the request row `for update`, refuses if `status <> 'new'`, finds the client by `(owner_id, client_phone)` or creates her, creates the order in `waiting_deposit` (title = request piece, note = request note, due date = `p_due` else `needed_by`), creates a measurement set when `measurements` is not null, sets `status='accepted', order_id`, and returns ids. The API passes the caller's id from `ctx`, never from the body.
2. Photos are copied by the API after the commit, with `PhotoStorage.copy(from, to)` (exists) from `request-photos` to `order-photos` at `<owner>/<order>/<n>.<ext>`, then paths are written to `orders.photo_paths`. If a copy fails the order stays, the response carries `photosCopied: false`, and the drawer says so (same "do not 500 after a commit" rule as ADR-441). The request photos are kept until the 30-day expiry job: `accepted` rows are not deleted by it, so accept must also remove the request folder after a successful copy (`removeFolder`).
3. Decline sets `status='declined'`; the row and photos stay until `expires_at` (30 days from creation, existing job). Declining an already accepted or declined request answers `409 REQUEST_ALREADY_HANDLED`. A message to the client is only offered as a WhatsApp template (no sending).
4. Measurements from a request become a measurement set labelled with the translated "From the request link" and the request date. Request measurements are millimetres already (the schema says so), same unit as `measurement_sets.data`.
5. Badge and banner count = requests with `status='new'` and `expires_at > now()`, returned as `newCount` by `GET /api/requests` (no second endpoint).
6. Photos are shown only as `<img>` from short-lived signed URLs (5 minutes), `alt` text from the piece, never as links that open the file, never `target=_blank` to the URL (ADR-441 accepted risk). EXIF location is not read or shown. Because the declared type is client-supplied, the drawer additionally relies on the bucket allow-list and `Content-Type` sniffing protection: the signed read URL is requested with the response forced to the stored image type; the build checks this against the storage API and, if it cannot, serves photos through the API route below with `X-Content-Type-Options: nosniff`.
7. Owner-side only; no new public route. `REQUEST_LINK_PUBLIC_ENABLED` is not consulted here: if the flag is off, existing rows are still reviewable by the owner (it only closes the public write path); the footer link block is hidden when the flag is off or the workshop link is off (same rule the profile screen already uses).

### API contract (OpenAPI + Postman updated)

- `GET /api/requests?status=new|all&limit&offset` returns `{ items: [{ id, name, phone, piece, note, neededBy, measurements, status, createdAt, photos: [{ index, signedUrl }] }], total, newCount }`, newest first. Photos signed through `requestPhotoStorage.signedReadUrls(paths, 300)`.
- `POST /api/requests/{id}/accept` body `{ pricePiastres (int >= 0), depositPaidPiastres? (<= price), dueDate? }` (strict). Returns `{ orderId, clientId, clientCreated, photosCopied }`. Errors: `NOT_FOUND`, `REQUEST_ALREADY_HANDLED` (409), `ORDER_PAID_TOO_HIGH` (existing), `VALIDATION_FAILED`, `UNAUTHENTICATED`. Order payments: a deposit adds one payment row through the existing payment path (see Reuse) so the paid amount stays owned by payments.
- `POST /api/requests/{id}/decline` returns `204`. Same 404 / 409.
- New schemas in `packages/schemas/src/incoming-request.ts` (extend that file: `incomingRequestSchema`, `listRequestsResponseSchema`, `acceptRequestInputSchema`, `acceptRequestResponseSchema`); new error code `REQUEST_ALREADY_HANDLED` in the error catalogue.

### Database

One migration `supabase/migrations/<ts>_accept_incoming_request.sql`: the function above, plus a partial index `incoming_requests_owner_new_idx on (owner_id, created_at desc) where status = 'new'`. No new grant on the table (owners already read and update `status`, `order_id` through RLS). pgTAP in `supabase/tests/database/incoming-requests.test.sql`: accept twice (second fails), accept reuses a client by phone, accept creates one client when absent, another owner cannot accept (function gets the wrong owner and finds nothing), `anon` and `authenticated` cannot execute the function, accepted rows survive the expiry job.

### Files to create / change

API:

- change `packages/api/src/ports/incoming-request-repository.ts`: add `listForOwner(ctx, query)`, `getForOwner(ctx, id)`, `decline(ctx, id)`, `accept(ctx.userId, id, input)` (the owner-side methods run through `withUser`, so RLS decides; accept calls the private function through the API role).
- change `packages/api/src/adapters/supabase/incoming-request-repository.ts` and `packages/api/src/adapters/memory/memory-store.ts` (in-memory twin for tests and local dev).
- create `packages/api/src/services/incoming-request-review.ts` (list, accept, decline; keeps `incoming-requests.ts`, the public path, untouched).
- create `packages/api/src/routes/incoming-requests.ts`, register in the app and `container.ts` (it already holds `incomingRequests` and `requestPhotoStorage`; it also needs `orderPhotoStorage` which exists for #436).
- change `packages/schemas/src/incoming-request.ts`, error catalogue, `packages/api/src/domain/incoming-request.ts` (pure helper `orderPhotoTargets(ownerId, orderId, requestPaths)` that builds the destination paths, so it is unit tested).
- change `supabase/seed.sql`: 3 requests like the board (two with measurements, one with photos placeholders), so `pnpm db:reset` shows the drawer.
  Web (`apps/web`):
- create `apps/web/src/features/incoming-requests/` with `RequestsDrawer.tsx`, `components/RequestCard.tsx`, `components/AcceptRequestDialog.tsx`, `components/RequestLinkFooter.tsx`, `hooks/use-requests.ts` (list + count, one query key), `hooks/use-request-actions.ts` (accept, decline), `model/request-view.ts` (relative time, tag list), `index.ts`.
- change `apps/web/src/features/orders/OrdersScreen.tsx` and `components/OrdersView.tsx`: banner above the board ("N requests from your link", button opens the drawer; hidden when zero).
- change `apps/web/src/shared/layout/AppNav.tsx` (`NavItem.key` and `NAV_ITEMS`) and `apps/web/src/features/workshop-shell/nav.ts`: **sidebar entry** "Requests" under the workshop section with the count badge (`workshopShell` reads the count through `use-requests`; badge hidden at zero; the render shows it on "Orders" at the top, the build puts it on its own entry to `/orders?requests=1`, which opens the drawer, so there is no dead link and no new route). `WORKSHOP_PATHS` needs no change.
- change `apps/web/messages/ar.json` and `en.json` (`requests.*`, `nav.requests`, `whatsapp.templates.requestReply`, `whatsapp.templates.requestDecline`; wording per `docs/design/copy.md`, Western digits, simple Fusha; Merna reviews the Arabic).
- create `apps/web/src/app/[locale]/dev/workshop/requests/page.tsx` (mock API, same pattern as `dev/workshop/profile`), used by the screenshots.

### Reuse (checked, with reasons)

- Drawer shell, buttons, tags, chips, `PageHeader`: `@tafsila/ui` (`docs/frontend/design-system.md`); I checked for an existing side drawer: if `packages/ui` has none, the build uses the same dialog primitive the WhatsApp send dialog (#434) and `PortfolioPick` use, with a side-anchored layout class, and does not add a second modal library.
- WhatsApp: `buildWhatsAppLink` (`packages/utils`) and the send dialog from #434 (`apps/web/src/features/whatsapp-send`); two new templates only in messages (ADR-426 point 1). Not copied.
- Phone normalisation: `normalizeClientPhone` (`packages/utils`), already applied when the request was stored, so accept compares E.164 directly.
- Client and measurement-set creation: logic lives in SQL inside accept for atomicity. Existing `createClient` / `saveMeasurementSet` services were considered; they cannot join one transaction with the order and the status change, so a SQL function is the only way to meet "exactly one, repeat refused". The column rules are copied from the same tables, not from new concepts.
- Order starting stage `waiting_deposit` and deposit rule: `domain/order-deposit.ts` and the order create path (`services/orders.ts`); the deposit is recorded with the existing payment service from #428 (`services/order-payments.ts`) after accept, not by writing `paid_piastres`.
- Photo copy/remove: `PhotoStorage.copy` and `removeFolder`; order photo path rule from `domain/order-photos.ts`. Cap 6 photos per order is never hit (requests hold at most 3).
- Signed reads: `signedReadUrls` as in `services/order-photos.ts`.
- Money inputs and formatting: the shared money field and formatter used by `RecordPaymentDialog` (orders feature) for the price and deposit.
- Link and copy: the request link display and copy control from the profile screen (`workshop-profile`), not a second one.
- Banner pattern: the existing alert/banner of the orders screen; no new component unless none exists.

### Design (match `renders/IncomingRequests.desktop.png`; no mobile render exists)

Drawer on the start side (right in Arabic) with title, count subtitle, close button; one card per request: photo tile (first photo, `<img>`, `object-cover`, a placeholder with the piece initial when none), name, piece, note (3 lines, expand), tags (photos sent, measurements sent, needed by date), relative time; actions "Accept and price", "Ask on WhatsApp", "Decline". Footer: link and "Copy link". Mobile: the drawer is full width, cards stack (photo above text). Empty state when no requests ("nothing new"). Decline asks confirmation and offers the polite decline template. Build with tokens only (colour, radius, spacing, type); never a hex value from the board; indigo workshop theme comes with #407 and arrives through the tokens. Known deviation to list in the screenshots README: the sidebar entry is separate from "Orders" (above).

### Test plan

Unit (Vitest):

- `domain/incoming-request`: `orderPhotoTargets` for 0, 1, 3 photos and mixed extensions; path never escapes `<owner>/<order>/`.
- `incoming-request-review` service (memory adapters): list newest first with `newCount` ignoring accepted, declined and expired; accept with price 150000 piastres and deposit 50000 creates order in `waiting_deposit`, one client, one payment; accept for a phone the owner already has reuses the client (`clientCreated:false`); second accept -> `REQUEST_ALREADY_HANDLED`; accept after decline -> 409; deposit above price -> `ORDER_PAID_TOO_HIGH`; another owner's request id -> 404; photo copy failure -> order kept, `photosCopied:false`, request still `accepted`; decline twice -> 409.
- Route tests (`routes/incoming-requests.test.ts`): 401 without token, 404 foreign id, 400 unknown body field (strict), 200 shapes match the schema, response never contains storage paths (only signed URLs).
- Web: `RequestCard` renders photos as `<img>` and never as `<a href>`/`<iframe>`/`<object>` (this asserts the ADR-441 rule), tags only for present data, `AcceptRequestDialog` validation (price required, deposit <= price), banner hidden at zero, badge value, relative-time model.
  Property (fast-check): `orderPhotoTargets` for any list up to 3 of random names and extensions yields unique in-folder paths.
  Database (pgTAP): as listed above. Concurrency: two accepts fired together through the function yield exactly one order (`for update` lock; tested by two sessions in the script or by calling twice in one transaction with the lock check, whichever the harness supports).
  e2e (Playwright, `apps/web/e2e/incoming-requests.spec.ts`), full flow: open `/{locale}/w/{slug}`, submit the public form with name, phone, piece and one photo -> sign in as that workshop -> `/orders` shows the banner "1 request" and the sidebar badge 1 -> open the drawer, the photo is an `<img>` that loaded (naturalWidth > 0) -> "Accept and price" with price and deposit -> redirect to the order, which has stage waiting for deposit, the photo in its strip, a client created by phone -> badge gone -> a second public request is declined, count drops and it leaves the list -> repeat accept via API call returns 409. Runs in ar and en.
  Visual: screenshots as below; also a snapshot of the drawer with 3 cards (ar, desktop).

Screenshots (required for the PR): `docs/test-cases/ui/screenshots/450/` with `requests-drawer`, `accept-dialog`, `empty`, `orders-banner` in `<view>.<ar|en>.<desktop|mobile>.png` (ar and en, desktop 1280 and mobile 390, through the dev route), plus `README.md` that says how they were taken, compares them with `renders/IncomingRequests.desktop.png` and `Orders.desktop.png`, and lists every difference from the render (same format as `screenshots/439/README.md`).

Manual test cases (new `docs/test-cases/ui/incoming-requests.md` and `docs/test-cases/api/450-incoming-requests.md`):

- TC-REQ-450-01 banner and sidebar badge match the new count; zero hides both.
- TC-REQ-450-02 drawer shows photos, name, piece, note, tags; Arabic RTL and English LTR.
- TC-REQ-450-03 accept creates a new client and an order in waiting for deposit with the photos and the measurement set.
- TC-REQ-450-04 accept for a known phone reuses the client.
- TC-REQ-450-05 accept twice is refused (second tab).
- TC-REQ-450-06 decline with the polite message; request leaves the list; row deleted after 30 days.
- TC-REQ-450-07 WhatsApp opens with the reply template and the client's number.
- TC-REQ-450-08 an uploaded file that is not an image (renamed .html / .svg) never runs: shown as a broken image only.
- TC-REQ-450-09 another workshop's request id answers 404.
- TC-REQ-450-10 phone width, keyboard focus order and Escape closes the drawer.

### Security (mandatory)

This screen renders files and text from the public. Before the PR the `security` subagent (`.claude/agents/security.md`) must review: (a) photos only in `<img>` with signed 5-minute URLs, no `dangerouslySetInnerHTML` anywhere for name, piece, note (React text only), no `javascript:`/`data:` links built from request fields; (b) the WhatsApp link is built only from the stored E.164 phone through `buildWhatsAppLink`; the text goes through `encodeURIComponent`; (c) the accept function: owner from the token, never the body, search_path empty, execute grants, lock order, idempotency; (d) no storage path or owner id in any response beyond signed URLs; (e) the copy never follows a path outside `<owner>/<request>/`; (f) EXIF/GPS is neither shown nor copied into anything readable (the build also strips it on copy if a cheap server-side re-encode exists; if not, it logs the limit as a risk in the decision file, per ADR-441); (g) the content-type check of the bucket allow-list. Findings are fixed or logged as accepted risks in the decision file. The "accepted risks to fix before `REQUEST_LINK_PUBLIC_ENABLED` in production" list in ADR-441 is not changed by this issue and stays a gate for M8.

### Docs to update (same PR)

`docs/SRS.md` (FR-WS-19: add the API routes and 409), `docs/decisions/450-incoming-requests-review.md`, `docs/test-cases/` (above), `docs/backend/tutorials/public-requests.md` (owner side), OpenAPI (`pnpm api:openapi`), Postman (`pnpm api:postman`, run `pnpm api:check`), seed data, `docs/design/copy.md` (new strings and glossary: "request"), `docs/milestones/M10-workshop-management.md` (tick #450), the status block in CLAUDE.md only if the next step changes.

### Risks

- Accept and the photo copy are two steps (database, then storage): handled by `photosCopied:false` and a retry-safe path (copy overwrites; a second "retry photos" is out of scope and listed as a follow-up only if needed).
- Race on double click or two tabs: the row lock plus the status check make the second call a 409; the button also disables while pending.
- Storage signing cost on a long list: the drawer lists `new` only, at most 20 a day per workshop (cap from #441), paged at 20.
- Orders page and sidebar both read the count: one shared query key, so one request.
- Mobile render does not exist for this board: the build designs from the desktop one and the tokens and says so in the screenshots README.
- Accepting offers no phone confirmation (the client typed it, no verification): the WhatsApp action is the way the workshop checks it; noted in the decision file.

### Size

M, as labelled (one migration, three routes, one drawer, one banner, one nav entry). Depends on #425, #426, #427, #436, #441, all merged. Labels left unchanged as asked; by the procedure this would be `status:ready` (plan:sonnet, size:M).

## Deviations

- Measurements: not saved as a measurement set. A set needs all 18 measurements (`measurementsSchema`) and reading one parses them all, so a set with the 4 values a client sends would break every read of the client's sets. The sizes are written into the new order's notes in centimetres instead (ADR-450 point 2).
- The deposit is recorded inside the accept function (one transaction, same rows the order create path writes) instead of by the payment service afterwards, so a failed deposit can never leave an order without it.
- Photo copy between two buckets: `PhotoStorage.copy` takes an optional destination storage and `PhotoStorage.bucket` names the bucket (the Storage copy call accepts `destinationBucket`).
- No `dev/workshop/requests` page: the existing `dev/workshop/orders/live` page already renders the whole orders screen, so the screenshots use it with `?requests=1`.
- The Orders page gets `requestLinkAvailable` from the server page (like the profile page) so the footer link follows `REQUEST_LINK_PUBLIC_ENABLED`.
- The query key of the orders moved to `entities/order` (`ORDERS_KEY`) so accepting a request can refresh the board without a feature cycle.
- The "ask on WhatsApp" opens the link directly with a new `requestReply` template (the send dialog only handles order message kinds).

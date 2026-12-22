## Plan #452: client approval screen, timeline, change requests

Size M is right but at the top end (small API + one migration + one screen). Labels `plan:sonnet`, `build:sonnet` stay. `needs-interactive.mjs` on the files below: `no`. Status: `status:plan-review` was already set; Merna approves with `status:ready`. No costly decision is open; the choices below are listed as decisions (ADR-452 written by the build).

### Approach

The #444 API only lets the workshop _make_ a link. This screen needs to _read_ it and to handle a change after approval, so three small API pieces are added, then one screen composed from them.

1. **Read the link state (workshop).** `GET /api/orders/{id}/approval` returns `{ status, createdAt, expiresAt, openedAt, notedAt, approvedAt, note, snapshot, drift }` for the live link, or `404 NOT_FOUND` when the order has none. It never returns the token or its hash (the token is shown only once, when the link is made). Owners can already select `order_approvals` rows except `token_hash` (ADR-444), so this is a plain read through the owner's RLS in the Supabase adapter; no new security-definer function. `note` is read here because the event holds only the approval id, never the text (ADR-444). `drift` = the order's current price, due date, fabric note and linked version compared with the snapshot (the fields that need a change request).
2. **Change request.** `POST /api/orders/{id}/change-requests` body `{ reason (1..300), changes: { pricePiastres?, dueDate?, fabricNote?, patternVersionId? } }` (at least one change, strict). One transaction in a private security-definer function `create_order_change_request`: locks the order, requires that the live link is `approved` (else `409 CHANGE_REQUEST_NOT_NEEDED`: use PATCH), applies the changes, writes ONE `order_events` row `change_request` with `data = { reason, price: {from,to}?, dueDate: {from,to}?, fabric: true?, version: true? , approvalId }` (differences only, no free text other than the reason), supersedes the approved link and creates the new link (same hashing and snapshot code path as `create_order_approval`; reuse it, do not copy its SQL). Returns the same `orderApprovalLink` as #444 (new URL, token once).
3. **Guard on the plain PATCH.** `updateOrder` (`packages/api/src/services/orders.ts`) refuses a change to `pricePiastres`, `dueDate`, `fabricNote`, `liningNote` or `patternVersionId` while the live link is `approved`, with `422 CHANGE_REQUEST_REQUIRED` (new code in `domain/errors.ts`, next to `PAID_FIELD_MOVED`) that points to the change-request route. A no-op value (same as current) passes. Without this the "a change after approval needs a new approval" criterion is only a UI convention.
4. **Order summary flag.** The order returned by list/get gets `approvalStatus: "sent"|"opened"|"noted"|"approved"|null` (live link, not superseded) so the board card and the order page can show "waiting for approval" / "approved" with no extra call per card. One left join in `listOrders`/`getOrder` in the Supabase order repository (not N+1); memory adapter mirrors it.
5. **Screen** `/{locale}/orders/[id]/approval` (workshop, behind the shell, like `/orders/[id]/fitting`):
   - Header: title, order number breadcrumb, status chip (sent / opened / noted / approved / expired / none), buttons "Edit specs" (opens the existing order edit dialog) and "WhatsApp reminder".
   - Left: timeline built from `GET /api/orders/{id}/events` filtered to `approval_*` and `change_request` (sent, opened, note with the text from `GET .../approval`, approved, change request with reason and old to new price/date); the last row shows "waiting for approval, sent N ago" while not approved. Times via the shared date formatter, Cairo day.
   - Right: phone preview of the client's page: reuse the client page's own components (see Reuse) fed with the snapshot; the photo uses the order's photo URL the workshop already has.
   - "What happens after approval" three cards (spec frozen, order moves to cutting step "measuring", any change = change request) as static copy from `messages`.
   - The nine-of-ten banner on the board is marketing copy: build it as static message text only if `docs/design/copy.md` allows the claim; otherwise omit it and say so in the PR (do not invent a statistic).
   - No link yet: empty state with "Send the link" (POST, then show the URL once with copy and WhatsApp send via `SendWhatsAppDialog` template `approvalLink`). Public links off in production (ADR-444) answers 404 on POST: show the existing "links are off" state used by the request-link screen.
   - Change request dialog: opened by "Edit specs" when the live link is `approved`: fields price, due date, fabric, version plus a required reason; shows the difference (price, date) before confirming; on success shows the new link (token once) and the old one is superseded. When not approved, "Edit specs" is the normal order edit.
6. **Order page and board:** `OrderCard` and `OrderDetailBody` show a small chip from `approvalStatus`; the order page gets a link "Client approval" to the screen.

### Files

Create:

- `supabase/migrations/<ts>_order_change_requests.sql`: add `change_request` to `order_events_kind_check` (drop/add, as `20261219120000_order_quotes.sql` did), `private.create_order_change_request` (execute revoked from `public, anon, authenticated`, granted to `api_app, service_role`), view-free `approval_status` read for orders.
- `packages/schemas/src/order-change-request.ts` (+ export in index): `changeRequestInputSchema`, `orderApprovalStateSchema` (workshop read), `approvalStatus` field on `orderSchema`.
- `packages/api/src/routes/order-change-requests.ts`, service functions `getOrderApproval`, `createChangeRequest` appended to `services/order-approvals.ts`; port methods `read`, `createChangeRequest` on `ports/order-approval-repository.ts`; Supabase + memory adapters; route `GET /orders/{id}/approval` added in the existing `routes/order-approvals.ts`.
- `apps/web/src/features/order-approval/` : `OrderApprovalScreen.tsx`, `components/ApprovalTimeline.tsx`, `ApprovalPhonePreview.tsx`, `AfterApprovalCards.tsx`, `ChangeRequestDialog.tsx`, `ApprovalStatusChip.tsx`, `hooks/use-order-approval.ts`, `model/timeline.ts` (pure: events + approval to rows), `index.ts`.
- `apps/web/src/app/[locale]/(workshop)/orders/[id]/approval/page.tsx` (same shape as the fitting page).
- `apps/web/e2e/order-approval.spec.ts`, `docs/decisions/452-approval-change-requests.md`, `docs/test-cases/ui/452-order-approval.md`, `docs/test-cases/ui/screenshots/452/` + `README.md`.

Change: `packages/schemas/src/order.ts` (event kind `change_request`, `approvalStatus`), `packages/api/src/services/orders.ts` (guard), `domain/errors.ts`, `container.ts`/`app.ts` (wire the route), `features/orders/components/OrderCard.tsx`, `OrderDetailBody.tsx`, `OrderWhatsAppActions.tsx` only if the reminder needs a new template key (see Reuse), `apps/web/messages/{ar,en}.json` (`orderApproval` namespace), sidebar/route guards if the shell lists routes, `openapi` snapshot, Postman collection, seed (below).

### Reuse (checked)

- Link creation, hashing, snapshot, supersede: `createOrderApproval` + `create_order_approval` (#444). The change-request function calls the same SQL helper for the snapshot and the token hash; extending it was checked: it does not fit as is because it cannot apply changes and write `change_request` in the same transaction, so a new function wraps it instead of copying.
- Events and stage track data: `GET /api/orders/{id}/events` and `useOrderEvents`-style hook used by `OrderStageTrack` (#433). Timeline reads the same events; no new events endpoint.
- Client page pieces: `features/client-approval/components/SpecRows.tsx` for the preview rows (do not redraw the spec list). If it is bound to the public hook, lift the presentational part out in this PR instead of copying.
- WhatsApp: `SendWhatsAppDialog` (`features/whatsapp-send`), `useOrderWhatsAppTarget`, template `approvalLink` in `shared/whatsapp/templates.ts` (already declared). Reminder = the same template, opened from `OrderWhatsAppButton`.
- Order edit: the existing `OrderFormDialog` for the plain edit. The change-request dialog is a new component because it needs a reason and a diff; it reuses the form field components inside `OrderFormDialog` (price, date, fabric) and the `@tafsila/ui` `Dialog`, `Field`, `Button`, `Chip`/`Badge` (check `docs/frontend/design-system.md` "Which component for what"; no new primitive).
- Errors/envelopes: `errorResponses`, `AppError` codes; money via `formatMoney`/`piastres` helpers in `packages/utils`; date formatting via the existing shared formatter (do not hand-format).
- Pattern of a workshop route + feature + e2e: `features/fitting`, `e2e/fitting.spec.ts`, `docs/test-cases/ui/screenshots/445/`.

### Rules for the build (from Merna)

- **Tokens only**: no hex, no raw px colours; board hex values are never copied (indigo comes from the workshop theme tokens, #407). Logical CSS properties for RTL.
- **Token never leaks to analytics**: the workshop page only ever has the URL in memory right after creation. It must not be put in the address bar, a query string, `localStorage`, a log, or any PostHog/Sentry event property. The screen emits only events with the order id and status, never the URL. Unit test: the analytics sanitizer (`shared/analytics/analytics.ts`, `public-link.test.ts`) masks `/a/<token>` in a captured event after the new screen is used; an e2e check that no captured analytics request body contains the token.
- **Screenshots** in `docs/test-cases/ui/screenshots/452/` for ar and en, desktop and mobile: `page` (timeline with all four steps), `waiting` (sent, none opened), `approved`, `no-link` (empty), `change-request` dialog, `links-off`/error; named `<state>.<ar|en>.<desktop|mobile>.png`; with a `README.md` listing each file, the state, and the board render it matches (`ClientApproval.desktop.png`, `.mobile.png`). Follow `screenshots/445/README.md`.
- **e2e** (`order-approval.spec.ts`, Playwright): (a) send link, copy shown once, timeline "sent"; (b) client opens `/a/{token}`, leaves a note, approves in a second page context, workshop timeline shows opened, note text, approved, order moved to measuring and chip "approved" on the board; (c) change price after approval asks for a reason, shows the price/date difference, creates a new link, the old link answers the "link no longer valid" page, status back to "waiting"; (d) plain PATCH of price after approval is refused (API-level `request`); (e) ar and en. **No hardcoded IPs or hosts in tests**: use the Playwright `baseURL`/the existing `support/app` helpers and `process.env` values; never `127.0.0.1`, `localhost` or a fixed port in the spec or in screenshots tooling (the existing `MAILBOX_URL` default in `support/mailbox.ts` stays the only place, and this spec does not need the mailbox).

### Test plan

- Unit: `model/timeline.ts` (events + approval to rows: all four steps in order, note text attached to the note row, change request row with price and date difference, missing steps shown as pending, superseded link shows only the latest, times sorted); `ApprovalStatusChip` per status incl. expired (`expiresAt < now` with a fixed clock); `ChangeRequestDialog` (reason required, no change disables confirm, difference shown, 422/409 mapped to messages); a11y labels; ar/en key parity (existing messages test).
- API unit/integration (memory + Supabase adapters): `GET /approval` 404 without a link, owner only, no token or hash in the body (strict schema), other user's order 404; `POST /change-requests`: not approved gives 409, approved applies fields and writes ONE event with the differences, supersedes the old link, returns a new URL, old token now 404 on the public routes, a second request supersedes again, reason empty/over 300 gives 422, extra keys rejected, another user's order 404, public links off 404; PATCH guard: price change after approval gives 422 `CHANGE_REQUEST_REQUIRED`, a same-value patch passes, title/notes still editable, before approval unchanged; `approvalStatus` on list and get (null, each status, superseded ignored). Permission test for the new routes (unauthenticated 401, other owner 404). RLS test: `order_approvals` readable by owner without `token_hash`, not by another owner.
- Property: none (no engine change).
- Visual: the screenshots above (Playwright `toHaveScreenshot` only if the repo already does for screens; otherwise the README set).
- Manual cases (`docs/test-cases/ui/452-order-approval.md`): TC-UI-452-01 send link and see "sent"; -02 timeline after client opens; -03 note text shows; -04 approve moves order and board chip; -05 reminder via WhatsApp; -06 change price after approval needs reason; -07 old link dead, new link works; -08 date difference logged; -09 mobile layout; -10 English LTR; -11 links off in production message; -12 token not in the address bar or analytics.

### Data, API, docs

- Migration as above (one new event kind, one private function). No new table. No breaking change to #444's contract; `approvalStatus` on `Order` is additive.
- OpenAPI (`pnpm api:openapi`), Postman (`pnpm api:postman`), `pnpm api:check`; seed: add an approved order and a sent order in the seed so the screen has data (`supabase/seed`).
- Docs: SRS FR-WS-20 status line (workshop screen built, change requests, ADR-452), `docs/decisions/452-approval-change-requests.md`, milestone brief M10 line, `docs/CONTEXT_MAP.md` (UI row for this feature), tutorial `docs/backend/` page on approvals if one exists, status in CLAUDE.md only if the next step changes.

### Decisions (listed, none costly)

1. A change after approval is a transactional change request (not "edit then approve again"), so the order never shows changed values under an old approval.
2. Fields that need a request: price, due date, fabric, lining, linked pattern version (title, notes, garment type, appointment are free).
3. One `change_request` event with only differences and the reason; the old link is superseded, never deleted (ADR-444).
4. The workshop can never read a token again; losing it means making a new link (which supersedes).
5. The statistic in the board banner is not shipped unless a documented source exists.

### Risks

- Guard on PATCH could break existing flows (stock, payments, quote apply price via PATCH): the build greps every `updateOrder` caller and the quote "apply price" path; if the quote applies a price to an approved order it must go through the same rule, tested.
- Token exposure in the workshop UI: handled by the leak rules above; the URL is held in component state only and cleared on dialog close.
- Orders list join cost: one left join on the partial unique index (`order_approvals_one_live_idx`), checked with the existing list perf test.
- Timeline with old events from before #444: missing steps render as pending, never as an error.
- Preview drift from the real client page: it renders the same `SpecRows`, so they cannot diverge.

## Deviations

- **Phone preview photo**: the workshop side has no read URL for the order photo without another call, so the preview shows the model-photo placeholder (the spec rows are the client page's own `SpecRows`, exported from the client-approval feature).
- **Banner "9 of 10"**: not shipped. No documented source for the statistic (decision 5 of the plan).
- **Reminder**: a new template `approvalReminder` (no link) instead of re-using `approvalLink`, because the token can never be read again after the link is made. The send of the link itself uses `approvalLink`. Neither opens the generic WhatsApp dialog (its kinds are order message kinds); they open wa.me directly and record nothing.
- **Timeline**: a step that never happened is absent (not a pending row); one "waiting" row closes the list while not approved. Steps of an older, superseded link are hidden, change requests stay.
- **`drift`** (fields of the order that differ from what the client was shown) is an array of field names on `GET /approval`; it drives a "make a new link" warning. No version drift (the snapshot holds no version).
- **`liningNote`** is accepted by the change request too (the guard already locked it).
- **`approvalStatus`** on `Order` is optional and nullable (additive, fewer fixture changes).
- **Edit specs** before approval opens the ordinary edit dialog through a small `OrderEditAction` exported by the orders feature (no second copy of the form).
- **e2e** uses one stateful API mock shared by the workshop page and the client's page (the repo pattern, no database). The refusal of a plain PATCH after approval (case d) is covered by the API integration tests, not by e2e.
- **Seed**: no new rows; the existing seeded sent link already gives the screen data. No pgTAP test for the new function (no Supabase in this environment); its SQL was run against a scratch Postgres with stub tables.

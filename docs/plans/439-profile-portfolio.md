# Plan: #439 Profile and portfolio screens (UI + portfolio API)

Copy of the approved plan comment on the issue.

**Approach.** Web `/profile` in the `(workshop)` group using the profile API (#431) plus a new portfolio API (small, issue scope) built on the order-photo storage of #436.

**Files**

- DB: `supabase/migrations/<ts>_portfolio_items.sql`: `portfolio_items` (`id`, `owner_id`, `photo_path`, `order_id?` composite FK, `caption` ≤120, `position`, `created_at`), `cardinality` limit 24 enforced by a trigger/check on count, RLS via `workshop_owner_ids('profile')`, storage reuse: photos are **copied by path inside `order-photos`** (portfolio items from orders reference the same object; uploads go to `order-photos/<owner>/portfolio/<uuid>.<ext>` and need a storage policy for that folder — extend the #436 policies). No client name stored.
- API: `GET/POST/DELETE /api/workshop/portfolio`, `PUT /api/workshop/portfolio/order` (reorder), `POST /api/workshop/portfolio/upload-url`; `services/portfolio.ts`, port/adapter, schemas; fill the `portfolio` array of the public card (#431 returns `[]`) with signed read URLs (5 min), strict schema unchanged (photo URL + caption only).
- Web `apps/web/src/features/workshop-profile/`: `ProfileScreen` (header, computed stats with note, about form: bio, specialties chips (≤8), price range, lead time, area, years, bulk), link switch and slug field (slug lock message from `WORKSHOP_SLUG_LOCKED`), "not published" chip, disabled marketplace card; `PortfolioGrid`, `PortfolioPickDialog` (delivered orders' photos via `GET /api/orders/:id/photos` of delivered orders — needs a small list: reuse `useOrders` filtered to `delivered` and `useOrderPhotos`; upload via `prepare-image` + signed URL). Not built: auto face-blur (ADR-410 point 8) — instead a per-photo confirm checkbox "no faces / client agreed".
- Messages ar/en, dev showcase, screenshots `…/439/`, e2e (save profile; pick from delivered order), test cases, OpenAPI/Postman/tutorial/seed.

**Reuse.** `useProfile`/#431 routes, #436 storage port + `prepare-image`, `Dialog`/`Sheet`, tags-chip input (check `packages/ui` and clients new-client dialog tags input; reuse). Created: portfolio table/routes (none exist).
**Decisions (ADR-439).** Portfolio items hold only photo path and caption; the owner must tick "I confirm no face or client consent" before adding (stored as boolean `confirmed`, required true). Photo is referenced, not duplicated; deleting the order's photo removes the portfolio item (cascade through a cleanup in the delete-photo service).
**Tests.** Unit/service (limit 24, other owner's order 404, confirm required), pgTAP (RLS, limit), public endpoint test: item has no client name/order id (strict schema), component + e2e. TC-PRF-439-*.
**Risks.** Security-relevant (public photos): run `security` audit. Size M→L watch; keep M by shipping reorder as up/down buttons. build:sonnet.

## Deviations

- **Copy instead of reference.** The plan said a portfolio item references the order photo's object. A signed URL of that object carries the order id in its path, which the public card must not show, and deleting the order photo would have needed a cascade. The API now copies the object to `order-photos/<owner>/portfolio/<uuid>.<ext>` when a photo is picked (new `PhotoStorage.copy`), so the item owns its file, the public URL shows no order id and nothing cascades. `portfolio_items.order_id` is kept only as a weak link (`on delete set null`).
- **No `confirmed` column per item exposed.** The column exists (check: always true); the API refuses a request whose `confirmed` is not `true`.
- **Candidates endpoint.** Added `GET /api/workshop/portfolio/candidates` (delivered orders with photos: title and photo URLs, never the client) instead of the web calling `useOrders` plus one photo request per order.
- **Slug/link switch** are on the screen (plan listed them) and the link switch is hidden when `REQUEST_LINK_PUBLIC_ENABLED` is off (read on the server page).

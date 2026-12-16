# Plan #431 · Workshop profile and settings (API)

**Approach.** One row per owner in `workshop_profiles`, created lazily on first `GET` from the account name. Authenticated routes `GET/PUT /api/workshop/profile` and `GET /api/workshop/profile/stats`; one unauthenticated read `GET /api/public/workshops/:slug` returning only public fields.

**Files**

- `supabase/migrations/<ts>_workshop_profiles.sql`: table, unique `slug` (check `^[a-z0-9-]{3,30}$`), bounds checks (bio ≤600, specialties ≤8, price/lead min≤max, overhead 0-100), RLS: write with `workshop_can(owner_id,'profile')`, members read name/contact via a view-free select policy for `profile` or any membership (`private.workshop_owner_ids('profile')`); a `security definer` function `private.public_workshop(slug)` (stable) is what the public route calls through the existing service-role/`api_app` connection, so no anonymous table access.
- Stats: `private.workshop_stats(owner)` function: delivered pieces (orders at stage `delivered`), on-time % (delivery event date ≤ `due_date`, from `order_events` stage history), clients count. Not stored.
- `packages/schemas/src/workshop-profile.ts` (+ reserved-slug list in `packages/utils/src/slug.ts` with tests).
- API: `ports/workshop-profile-repository.ts`, adapter, `services/workshop-profile.ts`, `routes/workshop-profile.ts`, `routes/public-workshops.ts` (mounted before auth, `rateLimit` from `middleware/rate-limit.ts`, 30/min per IP); wire like `health.ts` for the unauthenticated mount.
- Errors: `WORKSHOP_SLUG_TAKEN` 409, `WORKSHOP_SLUG_INVALID` 422, `WORKSHOP_PROFILE_NOT_PUBLIC` is just 404 `NOT_FOUND`.
- OpenAPI, Postman (profile, stats, public 404 when off), seed (profile + `request_link_enabled=true` for the demo slug), tutorial, SRS, errors.md, ADR.

**Reuse.** Route/service/port shape from #428; `rateLimit` from `design-analysis` route; `ERROR_CATALOGUE`; stats read `order_events` (#427), no new history. Created: `workshop_profiles` (no equivalent: `profiles` table holds account fields only, checked), slug util (none in `packages/utils`).

**Decisions (ADR-431).** Slug is immutable once `request_link_enabled` has been on (avoids dead shared links); changing it before that is allowed. Public payload excludes phone, address, client data (portfolio items are added by the portfolio issue; field present as empty array until then). Reserved slugs: `admin, api, app, login, signup, settings, workshop, requests, orders, clients, www`.

**Tests.** Unit: slug rules, reserved words, bounds. pgTAP: RLS (other owner invisible; member read only), stats vs seed (delivered count, on-time %). Route integration: 409/422, public 404 when off, public body has no phone/address (schema `.strict()` test), rate limit 429. Manual TCs: TC-WSP-431-01..03.
**Risks.** On-time % with no delivered orders returns `null`, not 0. Size M, build:sonnet fine; security subagent review (public endpoint). needs-interactive: no.

## Deviations

- **Slug list and rules live in `packages/schemas`, not `packages/utils`.** The request schema and the service both need them and `schemas` does not depend on `utils`; one home avoids a second package for one list.
- **Per-IP limiter reuses the user limiter's bucket code.** `middleware/rate-limit.ts` now has `createBuckets` shared by `rateLimit` (per user) and the new `ipRateLimit` (per address), plus a cap on kept buckets, instead of a second copy.
- **Slug lock.** Added `WORKSHOP_SLUG_LOCKED` (409) and a `slug_locked` column set by a trigger to enforce the "immutable once the link was on" decision in the database, so the rule holds for any writer.
- **Members read.** There is no team yet, so the select policy uses the `profile` permission only (same as writes); team members reading name and contact comes with #442.
- **Stats use `api_app` through `withApiRole`** (like the plan limits) because private functions are closed to `authenticated`; the caller's own id is the only argument for the authenticated route.
- **Seed.** The Kaftan's `created` event is dated 2026-11-14 so the seeded stats are meaningful (1 delivered, 100% on time, 5 clients); no extra orders were added.
- **`PUT` is partial** (fields sent change, the rest stay); a min above max is the ordinary 400 `VALIDATION_FAILED`.

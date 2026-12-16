# Plan — #441 Public request link

Copy of the approved plan comment on the issue.

**Security-sensitive (first public write path): plan:opus; `security` subagent review required before merge.**

**Approach.** Public web page `/{locale}/w/{slug}` (new route group `(public)`, no auth, no shell) reads the public card (#431) and posts a request. The API writes through a closed `private` function with the service role; owners read through RLS. Link is off in production until M8 (ADR-410 point 7).

**Files**

- Config: no feature-flag mechanism exists (code search: only `AUTH_GOOGLE_ENABLED` in `packages/config/src/env.ts`). Add `REQUEST_LINK_PUBLIC_ENABLED` (boolean, default false in production, true in dev/test) to `baseServerEnvSchema`, exposed through `loadPublicConfig`; the public API route returns 404 when false, the link switch in #439 is hidden when false.
- `supabase/migrations/<ts>_incoming_requests.sql`: `incoming_requests` (fields in the issue, `photo_paths text[] ≤3`, `status`, `order_id?`, `created_at`, `expires_at default now()+30d`), RLS select/update by `workshop_owner_ids('requests')`, **no grant to anon**; `private.create_incoming_request(...)` security definer (empty search_path, checks link enabled + daily cap 20/workshop/day in SQL under a lock on the profile row), execute only `api_app`/`service_role`; private bucket `request-photos` (10 MB, jpeg/png/webp), no storage policy for anon: uploads use signed upload URLs minted server-side; add to `STORAGE_BUCKETS` (account removal) and `supabase/config.toml`.
- API `routes/public-requests.ts`: `POST /api/public/workshops/{slug}/requests` (body: name, phone E.164 via `normalizeClientPhone`, piece, note ≤500, neededBy, optional measurements (bust, waist, hips, length validated with `measurementsSchema` bounds), `photos` count ≤3 with declared type/size, honeypot `website` field). Response: `{ ok: true, uploadUrls }` — nothing else readable. Rate limit via existing `ipRateLimit` (+ per-workshop cap → 429 `REQUESTS_LIMIT_REACHED`); 404 when link off or slug unknown (same body); honeypot filled → return the same 200 shape without storing. Use the corrected `ipRateLimit` (x-real-ip first) from #467.
- Cleanup job `packages/api/src/jobs/expire-requests.ts` (Inngest, daily cron; pattern from `jobs/design-analyze.ts`; inline queue in tests): deletes `status <> 'accepted'` rows with `expires_at < clock.now()` and their storage folders via `removeFolder`.
- Web `apps/web/src/app/[locale]/(public)/w/[slug]/page.tsx` + `features/public-request/` (mobile first, ar default): summary card, form with photo pickers (reuse `prepare-image` scaling + `upload-file.ts`), success state; no analytics/PII logging; `robots: noindex`.
- OpenAPI (`NOT_FOUND`, `RATE_LIMITED`, `VALIDATION_FAILED`), Postman, seed (open-shop slug), tutorial, SRS FR-WS-18, ADR-441, test cases, screenshots `…/441/`.

**Reuse.** `ipRateLimit`, public workshop route/service pattern (#431), `normalizeClientPhone` (#425), `measurementsSchema`, signed upload pattern + `PHOTO_*` constants (#436), Inngest setup, `removeFolder`, `Clock`. Created: table, private function, bucket, job, public page — nothing of the kind exists (code search).
**Decisions (ADR-441).** Honeypot returns success silently. Same 404 for off/unknown. Phone stored as given after normalisation; no email. Requests older than 30 days unaccepted are deleted (ADR-410 point 7). Per-workshop cap counted in DB.

**Tests.** pgTAP: anon cannot select/insert/execute; owner B cannot read A's; cap enforcement; expiry. API: 404 off, 429 limit, honeypot, validation (phone, photos>3, bad type), nothing readable back (response schema strict). Job test with clock port (expired deleted, accepted kept, photos removed via fake). Web component tests (form states), e2e with mocked storage: submit with 1 photo reaches API. Manual TCs TC-REQ-441-*.
**Risks.** Spam/abuse (rate limits, cap, honeypot, flag off in prod); orphan uploads (cleanup job removes folder with row; unrecorded uploads expire with signed URL — plan notes it). Size M→L; keep M, split job if needed. needs-interactive: no.

## Deviations

- The honeypot is a field named `website` inside the strict request body, and a filled one ends in `201 { ok: true, uploadUrls: [] }` after the phone and photo checks (so a bot cannot tell it apart from a real request that had no photos).
- The public response carries `index` and `signedUrl` per photo only (no path, no request id), so nothing stored can be read back.
- The photo paths are built inside `private.create_incoming_request` from the extensions the API accepted, so the table and its folder naming have one writer; the table has no insert grant for any role.
- The per-address limiter is 10 requests per hour (a burst of 10, then one every 6 minutes) on the POST, stricter than the 30 per minute of the public read.
- The global switch is `isRequestLinkPublic()` in `packages/config/src/env.ts` (explicit `REQUEST_LINK_PUBLIC_ENABLED` wins; otherwise off only in production). The public read (`GET /api/public/workshops/{slug}`) also answers 404 when it is off, so the page and both routes agree. The link switch in #439 is not built yet; it must read `requestLinkPublicEnabled` from `loadPublicConfig` when it is.
- The page sets `Referrer-Policy: no-referrer` and `X-Robots-Tag: noindex, nofollow` in `next.config.ts` and the `(public)` layout sets `robots` and `referrer` metadata. No `(public)` group existed before.
- The cleanup job is a nightly cron (`0 1 * * *` UTC) that lists up to 200 expired rows, removes their folders, then deletes the rows; photos first so a storage failure repeats on the next run.

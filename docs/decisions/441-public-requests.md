# ADR-441 · 2026-12-20 · Public request link: closed write path, silent honeypot, 30-day retention

**Context:** #441 is the first page that takes data from the public (FR-WS-18): a client without an account sends a request, with up to 3 photos, to a workshop through `/{locale}/w/{slug}`. Spam, abuse and leaking a client's data are the risks (NFR-04, NFR-05).

**Decision:**

- `incoming_requests` has no grant to `anon`, and no insert grant to anyone. Rows are created only by `private.create_incoming_request` (security definer, empty `search_path`, execute for `api_app` and `service_role` only). Owners read their rows and update `status` and `order_id` through RLS with `private.workshop_owner_ids('requests')`.
- The daily cap (20 requests per workshop per rolling 24 hours, `429 REQUESTS_LIMIT_REACHED`) is counted in the database under a lock on the workshop profile row, so parallel requests cannot pass it together. A per-address limiter (10 per hour) sits in front of it.
- An unknown slug, a workshop whose link is off and the global switch being off all answer the same `404 NOT_FOUND`. The slug is validated with `isValidWorkshopSlug` before it reaches the database.
- A filled honeypot field (`website`) is dropped silently with the same success shape and nothing stored. The answer of a stored request holds only `ok` and the signed photo upload URLs (strict schema); nothing about the stored request is readable by the public.
- Photos go to the private bucket `request-photos` (2 MB, jpeg/png/webp) through signed upload URLs minted by the API for paths the database function built (`<owner id>/<request id>/<n>.<ext>`). There is no storage policy for `anon`. The signed URL necessarily shows the owner's user id (a random UUID, not contact data).
- The phone is stored normalised to E.164 (`normalizeClientPhone`); no email is collected.
- A request nobody accepted is deleted after 30 days with its photos by a nightly job (ADR-410 point 7). Unrecorded uploads cannot exist: a signed URL is minted only after the row exists, and it expires.
- Public links are on in local, test and staging and off in production until the M8 legal pages: `REQUEST_LINK_PUBLIC_ENABLED` (explicit value wins), read by the API and by the page.
- The page is `noindex` and sends no referrer. A CDN rate limit is the real production guarantee; the in-memory limiter is per instance (as ADR-012's note on `ipRateLimit` says).

**Reason:** every abuse path is closed by something the database or the schema enforces, not only by the route; each point is cheap to change later except the table shape, which only adds columns.

**Hardening after the security review:**

- A photo in a public request is at most 2 MB (`MAX_REQUEST_PHOTO_BYTES`, also the bucket limit): the browser already scales to 1600 px, and this path must not fill free storage.
- If signing the photo uploads fails after the row is stored, the request stays and the answer is `201` with no upload URLs (the page then says the photos did not go and asks the client to send them on WhatsApp). A 500 would make the client retry and burn daily-cap slots.
- The Drizzle error of a failed insert repeats the bound parameters (name, phone, note). The adapter rewrites it without them and keeps only the SQLSTATE as the cause, so logs and Sentry hold no personal data.
- The cleanup job isolates each request: a folder that cannot be removed keeps its row and is retried the next night; the rest of the batch goes on.

**Accepted risks to fix BEFORE `REQUEST_LINK_PUBLIC_ENABLED` is turned on in production:**

- Limits per address and per phone are only an in-memory limiter per instance and a per-workshop cap: add a per-IP and per-phone limit in the database or a CDN rate limit.
- Storage exhaustion: 3 photos x 2 MB x 20 requests a day per workshop is up to 120 MB a day per workshop on the free tier; needs a global cap or a quota alert.
- `x-real-ip` is trusted as the platform sets it; confirm the production proxy overwrites it.
- The honeypot is weak against a targeted bot; add a challenge (for example Turnstile) if abuse appears.
- The content of an uploaded file is not verified (the type is declared by the client): the owner's review screen must show photos only as `<img>` and never open them as documents.
- EXIF (GPS) is stripped in the browser only; a direct API client can upload a photo with EXIF. The review screen must not show or forward location data, or the server must strip it.

# Test cases — Public request link (page, form and API)

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #441                        |
| SRS          | FR-WS-18, NFR-04, NFR-05    |
| Area         | api, web, db                |
| Last updated | 2026-12-20 (by PR for #441) |

## Test data

The seeded workshop `pro-workshop` (link on) and a second account with the link off. Screenshots: `docs/test-cases/ui/screenshots/441/`. The e2e sends up to 4 requests per run (one per project); a workshop takes 20 a day, so re-running it many times on one local database hits `REQUESTS_LIMIT_REACHED`; reset with `pnpm db:reset`.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                                   | Priority | Preconditions                       | Steps                                                                      | Expected result                                                                                     | Automated by                                                       | dev | staging |
| ------------- | --------------------------------------- | -------- | ----------------------------------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | --- | ------- |
| TC-REQ-441-01 | Send a request with a photo, no account | High     | Signed out, seeded link             | Open `/w/pro-workshop`, fill name, phone, piece, add a photo, send         | Thank-you shown; the request is stored for that workshop; the page never shows it back              | `e2e/public-request.spec.ts`, `routes/public-requests.test.ts`     | ⬜  | ⬜      |
| TC-REQ-441-02 | Required fields                         | High     | The page open                       | Send the empty form                                                        | Name, phone and piece say they are required; nothing is sent                                        | `e2e/public-request.spec.ts`, `request-form.test.ts`               | ⬜  | ⬜      |
| TC-REQ-441-03 | Link off or unknown slug                | High     | A workshop with the link off        | Open its page and call the POST; same for a slug that does not exist       | Same 404 body for both; the page says the link does not work; nothing stored                        | `routes/public-requests.test.ts`, `e2e/public-request.spec.ts`     | ⬜  | ⬜      |
| TC-REQ-441-04 | Global switch off                       | High     | `REQUEST_LINK_PUBLIC_ENABLED=false` | Open the page, call the card and the POST                                  | 404 everywhere (the production default until M8)                                                    | `routes/public-requests.test.ts`, `env.test.ts`                    | ⬜  | ⬜      |
| TC-REQ-441-05 | Honeypot                                | High     | A script                            | POST with `website` filled                                                 | `201 { ok: true, uploadUrls: [] }` and no row                                                       | `routes/public-requests.test.ts`                                   | ⬜  | ⬜      |
| TC-REQ-441-06 | Bad phone, photo type, size, count      | High     | The page open                       | POST a phone `12345`, a PDF, an 11 MB photo, four photos, an unknown field | `CLIENT_PHONE_INVALID`, `PHOTO_TYPE_NOT_ALLOWED`, `PHOTO_TOO_LARGE`, then 400 twice; nothing stored | `routes/public-requests.test.ts`                                   | ⬜  | ⬜      |
| TC-REQ-441-07 | Per-address limit                       | High     | One address                         | Send 11 requests within an hour                                            | The eleventh is 429 `RATE_LIMITED` with Retry-After; another address still works                    | `routes/public-requests.test.ts`                                   | ⬜  | ⬜      |
| TC-REQ-441-08 | Daily cap per workshop                  | High     | One workshop                        | Send 21 requests from different addresses in a day                         | The 21st is 429 `REQUESTS_LIMIT_REACHED`                                                            | `routes/public-requests.test.ts`, `incoming-requests.test.sql`     | ⬜  | ⬜      |
| TC-REQ-441-09 | Nothing readable by the public          | High     | A stored request                    | Call GET on the requests path, read the card, query the table as `anon`    | 404 or 405; the card holds no request data; `anon` gets permission denied                           | `routes/public-requests.test.ts`, `incoming-requests.test.sql`     | ⬜  | ⬜      |
| TC-REQ-441-10 | Owners are separate                     | High     | Two workshops                       | Owner B selects requests                                                   | Sees none of A's                                                                                    | `incoming-requests.test.sql`                                       | ⬜  | ⬜      |
| TC-REQ-441-11 | Cleanup after 30 days                   | High     | Expired and accepted rows           | Run the nightly job with a fixed clock                                     | Unaccepted expired rows and their photos are gone; accepted and fresh ones stay                     | `services/incoming-requests.test.ts`, `incoming-requests.test.sql` | ⬜  | ⬜      |
| TC-REQ-441-12 | Not indexed, no referrer                | Medium   | The page open                       | Read the response headers and the robots meta                              | `Referrer-Policy: no-referrer`, `X-Robots-Tag` and meta robots `noindex`                            | `e2e/public-request.spec.ts`                                       | ⬜  | ⬜      |
| TC-REQ-441-13 | Arabic and mobile                       | Medium   | The page open                       | Open in Arabic at 390 px, then English                                     | One column, labels and errors in the page language, start-side remove buttons                       | manual (screenshots `441/`)                                        | ⬜  | ⬜      |

## Manual run log

| Date | Tester | Env | Cases | Result | Notes |
| ---- | ------ | --- | ----- | ------ | ----- |

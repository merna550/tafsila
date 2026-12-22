# Public request link (FR-WS-18)

A client without an account opens `/{locale}/w/{slug}` (for example `/w/pro-workshop`, seeded) and sends a request with up to 3 photos. Decision: [441](../../decisions/441-public-requests.md). The links are on in local, test and staging and **off in production** until the M8 legal pages (`REQUEST_LINK_PUBLIC_ENABLED`, an explicit value wins).

## Send a request

```bash
curl -X POST "$API/api/public/workshops/pro-workshop/requests" -H "Content-Type: application/json" \
  -d '{"name":"Mona","phone":"010 1234 5678","piece":"Black abaya","note":"No embroidery","neededBy":"2027-01-15",
       "measurements":{"bust":900,"waist":700},"photos":[{"contentType":"image/jpeg","sizeBytes":400000}]}'
```

The answer is `201 {"ok":true,"uploadUrls":[{"index":0,"signedUrl":"..."}]}`. `PUT` each photo to its `signedUrl` with its content type; the URL is short-lived. Measurements are millimetres (the page takes centimetres). Nothing about the stored request is returned.

| Answer     | Why                                                                                                    |
| ---------- | ------------------------------------------------------------------------------------------------------ |
| 404        | Unknown slug, the workshop's link is off, or public links are off (all look the same)                  |
| 422        | `CLIENT_PHONE_INVALID`                                                                                 |
| 413 or 415 | `PHOTO_TOO_LARGE` (over 10 MB), `PHOTO_TYPE_NOT_ALLOWED`                                               |
| 400        | Bad body: more than 3 photos, a field too long, an unknown field, a measurement outside 5 to 250 cm    |
| 429        | `RATE_LIMITED` (10 per hour per address) or `REQUESTS_LIMIT_REACHED` (20 per workshop per rolling day) |

A body with the hidden `website` field filled gets the success answer and nothing is stored (that is how bots are dropped).

## Where the data lives

Table `incoming_requests` has no grant to `anon` and nobody can insert into it directly: `private.create_incoming_request` does, and only `api_app` and `service_role` can call it. Owners read their rows through RLS (`requests` permission); the review screen is the orders page drawer (#450, see below). Photos are in the private bucket `request-photos` under `<owner id>/<request id>/`.

## Cleanup

The Inngest function `requests.expire` runs nightly (01:00 UTC): requests not accepted within 30 days are deleted with their photo folders (photos first, so a storage failure is repeated the next night). With the inline queue (local, CI) it does not run by itself; tests call `expireIncomingRequests` with a fixed clock.

## Review, accept and decline (owner side, #450)

Decision: [450](../../decisions/450-incoming-requests-review.md). All three routes need the owner's bearer token.

```bash
curl "$API/api/requests?status=new" -H "Authorization: Bearer $TOKEN"
curl -X POST "$API/api/requests/$ID/accept" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"pricePiastres":150000,"depositPaidPiastres":50000,"dueDate":"2027-01-15"}'
curl -X POST "$API/api/requests/$ID/decline" -H "Authorization: Bearer $TOKEN"
```

The list answers `{ items, total, newCount }`, newest first; photos are `{ index, signedUrl }` (valid 5 minutes), never paths. Accept answers `{ orderId, clientId, clientCreated, photosCopied }`: one transaction finds the client by phone or creates her and creates the order at "waiting for deposit" with the deposit as its first payment; the photos are copied afterwards (`photosCopied: false` when one failed, the order stays). The sizes the client sent are written into the order's notes in centimetres. A request that is already accepted, declined or expired answers `REQUEST_ALREADY_HANDLED` (409); another owner's request id answers 404. The seed has three new requests for `pro@tafsila.test`.

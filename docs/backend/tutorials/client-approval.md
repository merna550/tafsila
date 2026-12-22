# Client approval (FR-WS-20)

Before cutting, the client agrees to the spec from her phone, with no account. Decision: [444](../../decisions/444-client-approval.md). The links are on in local, test and staging and **off in production** until the M8 legal pages (`REQUEST_LINK_PUBLIC_ENABLED`, the same switch as the request page).

## Make the link (workshop)

```bash
curl -X POST "$API/api/orders/$ORDER_ID/approval" -H "Authorization: Bearer $TOKEN"
```

The answer is `201 {"url":"https://.../a/<22 characters>","expiresAt":"...","status":"sent"}`. The spec (title, garment, fabric, lining, measurements day, price, deposit, due date, first photo) is frozen now; changing the order later does not change what the client sees. A new link supersedes the older one. The token exists only in this URL: the database keeps its SHA-256. The WhatsApp text is the `approvalLink` template of the web app (#426); the send screen is #452.

## The client's steps (public, no sign-in)

```bash
curl "$API/api/public/approvals/$TOKEN_FROM_URL"                       # the spec; marks the link opened once
curl -X POST "$API/api/public/approvals/$TOKEN_FROM_URL/approve"       # idempotent
curl -X POST "$API/api/public/approvals/$TOKEN_FROM_URL/note" -H "Content-Type: application/json" -d '{"text":"A bit shorter"}'
```

| Answer | Why                                                                                                               |
| ------ | ----------------------------------------------------------------------------------------------------------------- |
| 200    | The spec, `{status: approved}` or `{status: noted}`                                                               |
| 404    | Wrong, malformed, expired or replaced token, or public links off: one identical body, so a token cannot be probed |
| 400    | A note that is empty, over 500 characters or has an unknown field                                                 |
| 429    | `RATE_LIMITED`: 30 requests a minute per address, shared by the three routes                                      |

Approving moves an order in `waiting_deposit` to `measuring`, once; an order in another stage keeps its stage. A note after approval is ignored. The seeded link for the pro workshop's "Evening dress" order is `/a/SeedApprovalTokenDev01`.

## Where the data lives

Table `order_approvals` has no write grant and no readable token hash; four `private` functions change it and only `api_app` and `service_role` can call them. Expiry is judged with the instant the API passes in (the `Clock` port), so tests move time. Events `approval_sent`, `approval_opened`, `approval_note` and `approval_approved` are written by the functions into `order_events` (a note's text is never in an event). The page is `noindex`, sends no referrer and Sentry events mask `/a/<token>`.

## Reading the link and changing an approved order (#452)

- `GET /api/orders/{id}/approval` returns where the live link stands (status, times, the client's note, `drift`). It never returns the token or its hash; `404` when the order has no live link.
- `POST /api/orders/{id}/change-requests` changes an **approved** order (price, due date, fabric, lining, pattern version) with a reason, logs one `change_request` event with only the differences, supersedes the approved link and returns the new URL once. `409 CHANGE_REQUEST_NOT_NEEDED` while the order is not approved.
- After approval, `PATCH /api/orders/{id}` and "apply quote" answer `422 CHANGE_REQUEST_REQUIRED` for those fields.
- Orders carry `approvalStatus` (`sent`, `opened`, `noted`, `approved` or null) for the board.

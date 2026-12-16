# Workshop clients: phone, tags, summary and filters (FR-WS-01, FR-WS-02)

`/api/clients` stores a phone, an area and up to 5 tags per client, and returns a summary for the list screen. Decision: [425](../../decisions/425-client-phone.md). Examples use the seeded pro user (`pro@tafsila.test`) and test numbers only.

## Phone

Send any common form; the API stores E.164. An Egyptian mobile (`010 1234 5678`, `٠١٠…`, `+20…`) or an international number starting with `+` or `00` is accepted. Landlines and bare local numbers answer `CLIENT_PHONE_INVALID` (422). A second client with the same number in the same workshop answers `CLIENT_PHONE_TAKEN` (409); another workshop may have it. `PATCH` with `"phone": null` clears it.

```bash
curl -X POST "$API/api/clients" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"name":"Mona","phone":"010 0000 0093","area":"Nasr City","tags":["VIP","bride"]}'
```

## Search and filters

`GET /api/clients?q=` matches the name, or the phone when the text has at least 4 digits (one leading 0 is dropped, so `0100000` finds `+2010000000xx`). `filter` is one of:

| filter             | Clients returned                                         |
| ------------------ | -------------------------------------------------------- |
| `open`             | have an order that is not delivered                      |
| `owes`             | balance above zero (sum of price minus paid, all orders) |
| `old_measurements` | no measurement set, or the newest is older than 180 days |

```bash
curl "$API/api/clients?filter=owes&q=000011" -H "Authorization: Bearer $TOKEN"
```

## Summary fields

Each client carries `summary`: `measurementSetCount`, `latestSizeLabel`, `lastMeasurementAt`, `ordersCount`, `lastOrder` (`id`, `title`, `stage` of the newest order, or null) `balancePiastres` and `overdue` (true when one of her orders has late money: remaining above 0 and the order is delivered or its due date in Cairo has passed). The whole page is one query.

## Import (FR-WS-04)

`POST /api/clients/import` takes up to 500 `{ name, phone, area? }` rows. Send it first with `"dryRun": true` to see what would happen and how many more clients the plan allows (`remaining`, null = unlimited); nothing is written. Send it again with `"dryRun": false` to create them. Each row gets a status: `new` (dry run) or `created`, `phone_taken` (she already has the number), `duplicate_in_file` (same number earlier in the request) or `invalid_phone` (`phone` is null). The phone is required, normalised like the single create. A real run that would pass the plan's client limit creates nothing and answers 409 `CLIENT_LIMIT_REACHED` with `details.maxClients`, `current` and `requested`. A number added by another request between the dry run and the import is reported as `phone_taken`, not as an error.

```bash
curl -X POST "$API/api/clients/import" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"clients":[{"name":"Mona","phone":"010 0000 0094"},{"name":"Salma","phone":"01112345678","area":"Maadi"}],"dryRun":true}'
```

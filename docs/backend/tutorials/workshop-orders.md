# Workshop orders: number, appointment, links and history (FR-WS-05, FR-WS-06)

An order carries what the workshop canvas shows. Decision: [427](../../decisions/427-order-details.md). Examples use the seeded pro user (`pro@tafsila.test`).

## Numbers

Every order gets the next number of its workshop, from 1001. The database assigns it; a number in the request body is ignored, and a number is never reused after a delete. Two parallel creates always get different numbers.

## Garment, notes and the next appointment

```bash
curl -X POST "$API/api/orders" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"clientId":"'$CLIENT'","title":"Evening dress","garmentType":"Evening dress","fabricNote":"Black satin",
       "nextAppointment":{"at":"2026-12-20T09:00:00+02:00","kind":"fitting"}}'
```

`nextAppointment.at` needs a UTC offset; `kind` is `measuring`, `fitting` or `delivery`. `PATCH` with `"nextAppointment": null` clears it.

## Find orders

`GET /api/orders?q=1002` (or `#1002`, or `#١٠٠٢`) finds the number; text finds the title or the client's name. `GET /api/orders?appointmentOn=2026-12-20` returns the orders whose appointment falls on that Cairo day, soonest first. The seed gives two pro orders an appointment tomorrow.

## Link a pattern and measurements

Send `patternVersionId` (the design is taken from it) and `measurementSetId`. A version, design or set that is not yours answers 404. A `designId` that is not the version's, or a set that belongs to another client, answers 400 `VALIDATION_FAILED`. Deleting the design clears the link; the order stays. The seed order `…c7` of `trial@tafsila.test` is linked to the seed dress.

## History

`GET /api/orders/{id}/events` lists `created` and every stage change, oldest first, with the actor and time. Triggers write `created`, `stage` and payments. The one event a user may add is `message`: `POST /api/orders/{id}/messages` with `{ "kind": "stageUpdate" | "paymentReminder" | "fittingAppointment" }` stores which ready message was opened in WhatsApp (`data.template`), never its text (ADR-434); the table grant and policy allow nothing else. `deliveredAt` on the order is the time of the last move to `delivered`, and is null in any other stage.

```bash
curl "$API/api/orders/$ORDER/events" -H "Authorization: Bearer $TOKEN"
```

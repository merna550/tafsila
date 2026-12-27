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

## Photos

An order keeps up to 6 private photos in the bucket `order-photos` (paths `<owner>/<order>/<n>.<ext>`). The browser scales a photo to at most 1600 px first; the API never touches the bytes.

```bash
# 1. Ask for a signed upload (type and size of the scaled file); the path is recorded on the order
curl -X POST "$API/api/orders/$ORDER/photos" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"contentType":"image/jpeg","sizeBytes":420000}'
# 2. PUT the file to the returned signedUrl (no sign-in needed, short-lived)
curl -X PUT --data-binary @model.jpg -H "Content-Type: image/jpeg" "$SIGNED_URL"
# 3. List with signed read URLs (valid 5 minutes)
curl "$API/api/orders/$ORDER/photos" -H "Authorization: Bearer $TOKEN"
# 4. Remove the photo at position 0 (the others move up)
curl -X DELETE "$API/api/orders/$ORDER/photos/0" -H "Authorization: Bearer $TOKEN"
```

`index` in the answers is the 0-based position, the `n` of the delete. A seventh photo answers 409 `ORDER_PHOTO_LIMIT`; a position with no photo answers 404 `ORDER_PHOTO_NOT_FOUND`; another user's order answers 404. Deleting the order or the account removes the files. If the PUT fails, call DELETE for that position, or the empty place counts against the 6.

## Fit corrections (issue #445)

```bash
# Note what was pinned at the fitting (replaces the pending list; deltas in mm, negative = smaller)
curl -X PUT "$API/api/orders/$ORDER/fit-corrections" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"corrections":[{"measurementKey":"waist","deltaMm":-20,"note":"tight at the side"}]}'
# Read them: also the linked pattern and what the pending ones would change (the engine runs, nothing is saved)
curl "$API/api/orders/$ORDER/fit-corrections" -H "Authorization: Bearer $TOKEN"
# Apply: a new measurement set (old measurements plus the deltas) and a new version of the linked design
curl -X POST "$API/api/orders/$ORDER/fit-corrections/apply" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"updateClient":true}'
# After three orders with the same correction, the client's hint
curl "$API/api/clients/$CLIENT/correction-hints" -H "Authorization: Bearer $TOKEN"
```

An order without a linked pattern answers 409 `FIT_NO_PATTERN` (the notes stay). A pattern the engine refuses answers 422 `PATTERN_INVALID` and saves nothing, not even the measurement set. Fitting photos use `POST/GET /api/orders/$ORDER/fit-photos` and `DELETE …/fit-photos/front|back`, like the order photos.

## Fabric and lining from stock (issue #518)

`fabricNote` and `liningNote` stay the text. Next to each an order holds `fabricItemId` / `liningItemId`: the stock item the text was picked from, or null.

```bash
# Create with a picked fabric (the id needs its note)
curl -X POST "$API/api/orders" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"clientId":"'$CLIENT'","title":"Dress","fabricNote":"Satin · Navy","fabricItemId":"'$ITEM'"}'
# A new note without an id clears the link; the same note again leaves it
curl -X PATCH "$API/api/orders/$ORDER" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"fabricNote":"Plain cotton"}'
```

An item of another workshop answers 404 `STOCK_ITEM_NOT_FOUND`; an archived one 409 `STOCK_ITEM_ARCHIVED` (only when the id changes, so an order keeps saving after its item is archived later); a lining sent as fabric is 400. A change request takes the same ids inside `changes`, valid only with their note. Picking deducts nothing: use the stock movement for that.

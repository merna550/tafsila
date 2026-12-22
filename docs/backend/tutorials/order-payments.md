# Order payments ledger (FR-WS-08, FR-ORD-04)

Each payment is a row with amount, method, date, receiver and note. Decision: [430](../../decisions/430-order-payments.md). Examples use the seeded pro user (`pro@tafsila.test`).

## Record a payment

```bash
curl -X POST "$API/api/orders/$ORDER/payments" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"amountPiastres":30000,"method":"instapay","note":"second payment"}'
```

`method` is `cash`, `instapay`, `wallet`, `bank` or `other`. `paidOn` (`YYYY-MM-DD`) defaults to today in Cairo and cannot be in the future (`PAYMENT_DATE_IN_FUTURE`). `receivedBy` defaults to the account name. A payment above price minus paid answers 422 `ORDER_PAID_TOO_HIGH`; even when two arrive at the same moment the database lets only the one that fits through.

## The paid amount is a sum

`paidPiastres` on the order is the sum of the payments that are not voided; the database keeps it in step. `PATCH /api/orders/{id}` with `paidPiastres` answers 422 `PAID_FIELD_MOVED`. The deposit sent to `POST /api/orders` becomes the first payment.

## Read and void

```bash
curl "$API/api/orders/$ORDER/payments" -H "Authorization: Bearer $TOKEN"
curl -X POST "$API/api/order-payments/$PAYMENT/void" -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" -d '{"reason":"Entered twice"}'
```

A voided payment stays in the list with `voidedAt` and `voidReason`; the paid amount drops by it. Voiding twice is 409 `ORDER_PAYMENT_VOIDED`; another workshop's order or payment is 404. Both writes add `payment` / `payment_void` rows to `GET /api/orders/{id}/events`. The seed abaya (`…c2`) has a voided payment.

## Reports: the payments page, the summary and who owes (FR-WS-09, FR-WS-10)

Decision: [438](../../decisions/438-payment-reports.md). Voided payments never count; days are Cairo days; money is in piastres.

```bash
curl "$API/api/order-payments?from=2026-12-01&to=2026-12-31&method=cash&q=1002&limit=20" -H "Authorization: Bearer $TOKEN"
curl "$API/api/order-payments/summary?from=2026-12-01&to=2026-12-31" -H "Authorization: Bearer $TOKEN"
curl "$API/api/order-payments/outstanding" -H "Authorization: Bearer $TOKEN"
```

- **List** answers a page (`items`, `total`, `limit`, `offset`), newest first. Each item has the client, the order number and title, and `status`: `deposit` (first payment of the order), `partial`, or `full` (this payment completed the price). `q` matches the client name, the order title, or the order number when it is digits.
- **Summary** (`from`/`to` default to this month so far): `collectedPiastres` and `paymentCount` for the period, `outstandingPiastres` over every order with a remainder, `late` (remaining above 0 and the due date passed or the order delivered), `methodSplitPercent` (whole percents adding to 100) and `monthly`, always six months with 0 for quiet ones.
- **Outstanding** lists each client's remainder, biggest first, with the oldest late order and `daysLate`.

A period whose `from` is after `to` is 400 `VALIDATION_FAILED`. Another workshop's payments never appear. With the seed, the pro user owes 625000 over 4 clients and 210000 of it is late (see [seed data](../seed-data.md)).

## Workshop home

`GET /api/workshop/home` (no query; [ADR-448](../../decisions/448-workshop-home.md)) answers everything the home screen shows in one call: `collected` (this month, last month and the whole percent change, `null` when last month is 0), `owed` (what is left, the late amount and the late order count), `orders` (open orders, delivered since Saturday, open orders per stage), `clients` (new this month and total), `appointmentsToday` (Cairo day, soonest first), `monthly` (six months) and `lateTop` (up to five clients' oldest late order, biggest balance first). The money numbers come from the same services as the three routes above, so they always agree.

```bash
curl "$API/api/workshop/home" -H "Authorization: Bearer $TOKEN"
```

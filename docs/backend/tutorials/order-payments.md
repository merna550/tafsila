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

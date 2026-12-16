# Test cases - Pricing API

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #446                        |
| SRS          | FR-WS-23, FR-WS-24          |
| Area         | api                         |
| Last updated | 2026-12-19 (by PR for #446) |

## Test data

Seed accounts from `supabase/seed.sql` (see `docs/backend/seed-data.md`): `pro@tafsila.test` has a quote on the delivered Kaftan (cost 141900, sold at 150000) and the template "Abaya, standard"; `hobby@tafsila.test` has none.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                         | Priority | Preconditions           | Steps                                                                  | Expected result                                                                   | Automated by                                             | dev | staging |
| ------------- | ----------------------------- | -------- | ----------------------- | ---------------------------------------------------------------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------- | --- | ------- |
| TC-PRC-446-01 | The board's example           | High     | `pro@` order            | PUT a quote with lines costing 4,350 EGP, margin 80                    | cost 435000, suggested 783000, rounded 785000                                     | `routes/order-quotes.test.ts`, `price-quote.test.ts`     | ⬜  | ⬜      |
| TC-PRC-446-02 | Overhead and hourly rate      | High     | profile 150 EGP/h, 10%  | PUT a labour line without a unit cost and no overhead                  | labour at the hourly rate, an overhead line of 10% of the others                  | `routes/order-quotes.test.ts`                            | ⬜  | ⬜      |
| TC-PRC-446-03 | Prefill and last save wins    | Medium   | order, stock item       | GET before saving; PUT twice; GET again                                | `saved: false` with stock cost; then the last save, `saved: true`                 | `routes/order-quotes.test.ts`                            | ⬜  | ⬜      |
| TC-PRC-446-04 | Apply sets the price and logs | High     | saved quote             | POST /quote/apply; read the events                                     | order price = final price; a `price` event with from and to                       | `routes/order-quotes.test.ts`, `order-quotes.test.sql`   | ⬜  | ⬜      |
| TC-PRC-446-05 | Apply below what was paid     | High     | paid 90000, final 50000 | POST /quote/apply                                                      | 422 `ORDER_PAID_TOO_HIGH`; the price is unchanged                                 | `routes/order-quotes.test.ts`                            | ⬜  | ⬜      |
| TC-PRC-446-06 | Another workshop              | High     | `hobby@` token          | GET, PUT, apply, similar prices of a pro order; templates              | 404 on the order routes; templates of the other workshop are not listed           | `routes/order-quotes.test.ts`, `order-quotes.test.sql`   | ⬜  | ⬜      |
| TC-PRC-446-07 | Similar prices                | Medium   | orders of one garment   | GET /orders/{id}/similar-prices                                        | same garment only, last 12 months, price, markup of its quote and month           | `routes/order-quotes.test.ts`                            | ⬜  | ⬜      |
| TC-PRC-446-08 | Loss list                     | High     | `pro@` seed             | GET /orders/loss-list                                                  | 200 (not read as an id); the Kaftan (markup 6%) is listed, orders at 15%+ are not | `routes/order-quotes.test.ts`, `order-quotes.db.test.ts` | ⬜  | ⬜      |
| TC-PRC-446-09 | Templates                     | Medium   | `pro@`                  | POST, GET and DELETE /price-templates                                  | 201, listed, 204; a second delete is 404                                          | `routes/order-quotes.test.ts`, `order-quotes.test.sql`   | ⬜  | ⬜      |
| TC-PRC-446-10 | Limits                        | Medium   | local Supabase          | Save a margin above 500, a negative price, lines that are not an array | the database refuses (23514); the API answers 400 first                           | `order-quotes.test.sql`, `order-quotes.test.ts` (schema) | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

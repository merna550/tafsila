# Pricing (FR-WS-23, FR-WS-24)

Price a piece from its real cost, apply the price to the order and learn from past orders. Decision: [446](../../decisions/446-pricing.md). Examples use the seeded pro user (`pro@tafsila.test`). The `money` permission is needed; without it every call answers 403.

Margin is a **markup on cost**: `price = cost x (1 + margin / 100)`, so a cost of 4,350 EGP at 80% is 7,830 EGP. Money is in piastres; a quantity is in thousandths of a unit (2500 = 2.5 m).

## Read, price and save

```bash
curl "$API/api/orders/$ORDER/quote" -H "Authorization: Bearer $TOKEN"
curl -X PUT "$API/api/orders/$ORDER/quote" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"lines":[{"kind":"main_fabric","quantityMilli":2500,"unitPiastres":100000},{"kind":"labour","quantityMilli":4000,"unitPiastres":null}],"marginPercent":80,"rounding":"50"}'
```

`GET` returns the saved quote, or a prefill (`saved: false`): metres from the linked version's saved fabric calculation, unit costs from stock items named like the order's fabric and lining notes, a labour line at the hourly rate, the workshop's overhead percent and a 50% margin. `kind` is `main_fabric`, `lining`, `accessories`, `outsourced` or `labour`; overhead is computed. A labour line with `unitPiastres: null` takes the hourly rate of the workshop profile. The response has `costPiastres`, `suggestedPiastres`, `roundedPiastres` (nearest 50 EGP) and `finalPiastres` (what you decide; omitted means the suggestion, or the rounded one with `rounding: "50"`). Saving again replaces the quote.

## Apply to the order

```bash
curl -X POST "$API/api/orders/$ORDER/quote/apply" -H "Authorization: Bearer $TOKEN"
```

Sets the order price to `finalPiastres` and writes a `price` event (`GET /api/orders/{id}/events` shows `fromPiastres` and `toPiastres`). Answers 422 `ORDER_PAID_TOO_HIGH` when more than the new price was already paid, and 404 when no quote is saved.

## Templates, similar prices, loss list

`GET/POST /api/price-templates` and `DELETE /api/price-templates/{id}` keep named sets of lines with a margin. `GET /api/orders/{id}/similar-prices` lists the last 12 months of orders with the same garment type (price, the markup of their quote, month). `GET /api/orders/loss-list` lists delivered orders whose quote shows a markup under 15%, lowest first; in the seed it is the Kaftan.

## Cost of a linked fabric (issue #518)

The prefill of an order without a saved quote takes the unit cost of the stock item linked as the order's fabric or lining (even if it was archived since). An order with no link falls back to matching the note with an item's name or its "Name · Colour" label.

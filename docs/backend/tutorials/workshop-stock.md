# Fabric stock (FR-WS-25)

Fabric, lining and accessories the workshop holds, with what moved them. Decision: [432](../../decisions/432-fabric-stock.md). Examples use the seeded pro user (`pro@tafsila.test`).

## Add an item and buy stock

```bash
curl -X POST "$API/api/stock" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"kind":"fabric","name":"Black crepe","colour":"Black","widthCm":150,"unit":"cm","costPiastres":12000,"lowAt":500}'
curl -X POST "$API/api/stock/$ITEM/movements" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"kind":"purchase","quantity":3000,"costPiastres":12000}'
```

`kind` is `fabric`, `lining` or `accessory`; `unit` is `cm` (cost is per metre) or `piece`. A new item holds 0: the quantity only moves with movements.

## Use on an order, adjust

```bash
curl -X POST "$API/api/stock/$ITEM/movements" ... -d '{"kind":"use","quantity":400,"orderId":"'$ORDER'"}'
curl -X POST "$API/api/stock/$ITEM/movements" ... -d '{"kind":"adjust","quantity":-100,"note":"Counted again"}'
```

Send a positive quantity for a purchase or a use (the API stores a use as negative). An adjust is signed, not zero, and needs a note. Using more than is held answers 409 `STOCK_NOT_ENOUGH`, even when two uses arrive together (the database locks the item). An order of another workshop answers 404. `GET /api/stock/{id}/movements` lists the history, newest first; movements are never edited or deleted. `GET /api/orders/{id}/stock-uses` lists what was used on one order (newest first, with `itemName`, `itemColour` and `itemUnit`); it is what the order page's "fabric from stock" card reads. Another workshop's order answers 404.

## Low items, value, archive

`GET /api/stock/summary` returns `count`, `lowItems` (quantity at or below `lowAt`) and `valuePiastres` (null without the `money` permission). `GET /api/stock?kind=lining&q=ivory` filters; `archived=true` lists hidden items. `DELETE` works only on an item without movements (otherwise 409 `STOCK_ITEM_HAS_MOVEMENTS`); archive it with `PATCH {"archived": true}`.

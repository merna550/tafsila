# ADR-440 · 2026-12-16 · Fabric stock screen: metres on screen, centimetres stored; the order page reads its own uses

**Context:** #440 puts the stock list (FR-WS-25) and "fabric from stock" on an order on screen over the #432 API.

**Decision:**

- Cloth is stored in centimetres and shown and typed in metres (one to two decimals, Arabic or Latin digits, `,` or `٫` accepted); pieces stay whole numbers. The conversion lives in `packages/utils/src/stock-quantity.ts` with a round-trip property test. Costs are typed in pounds per metre or per piece and sent as piastres.
- `GET /api/orders/{id}/stock-uses` returns the uses of stock on one of the caller's orders (movement plus `itemName`, `itemColour`, `itemUnit`), newest first; another workshop's order answers 404. The order page card reads it; an item archived later keeps its name there.
- The money columns follow the API: without the `money` permission the summary value is null and the heading leaves "stock worth" out; item costs show a dash.
- A refusal such as `STOCK_NOT_ENOUGH` (409) is shown inside the open dialog in the page language, from the API message; other failures use the shared toast handler (ADR-030).
- The stock feature never imports orders. The orders feature builds `StockWithOrders` (the screen with the order picker) and `OrderStockSection` (the card and its dialog) and the route uses them.
- Row buttons: purchase, use, adjust and hide (archive). Hiding keeps the history; deleting an item is not offered in the UI.
- The "last use" column and the leftovers panel of the board are not built (no API field; the panel is FR-WS-26).

**Reason:** one small read route; everything else is UI and cheap to change.

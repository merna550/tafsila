## Plan — #440 Fabric stock screen and use on an order (UI)

**Approach.** New feature `apps/web/src/features/stock/` over the #432 API (items, movements, summary), page `/stock` in the `(workshop)` group, sidebar entry under "tools". Match `renders/FabricStock.desktop.png`.

**Files**

- `hooks/`: `use-stock.ts` (list with `kind`/`q`), `use-stock-summary.ts`, mutations: create/patch/archive item, `useAddMovement`; `use-order-stock-uses.ts` for the order page (movements of kind `use` with `order_id`: **gap** — #432 has `GET /api/stock/{id}/movements` per item only; add `GET /api/orders/{id}/stock-uses` (small API addition, route in `routes/stock.ts`, OpenAPI/Postman/path-list test)).
- `components/`: `StockSummaryHeader` (count, low count, value — value hidden when API omits it), `LowStockBanner`, `StockTable` (swatch from colour name as text, kind tabs all/fabric/lining/accessory, search, remaining in red when ≤ low_at), dialogs `AddItemDialog`, `PurchaseDialog`, `UseOnOrderDialog` (order picker from `useOrders`, quantity), `AdjustDialog` (note required); `STOCK_NOT_ENOUGH` shown inline from the API error.
- Order page card "fabric from stock" in `features/orders` (container + presentational per depcruise).
- `workshop-shell/nav.ts` entry; messages ar/en; dev showcase; screenshots `…/440/` ar/en × desktop/mobile compared with the render; e2e (`stock.spec.ts`: add, purchase, use more than held → error, adjust); test cases TC-STK-440-*.

**Reuse.** `Table`, `Tabs`, `Dialog`, `Select`, `Badge`, `useToast`, `ApiError.issues` (from #435), `useOrders`. Created: whole feature (no stock UI exists).
**Decisions (ADR-440).** Quantities are shown in metres for `cm` items (÷100, one decimal) and entered in metres; stored in cm. Money columns follow the API (omitted without `money` permission).
**Risks.** metre/cm conversion bugs → helper in `packages/utils` with property test (round trip). Size M, build:sonnet.

## Deviations

- **Last-use column and the "what the leftovers can make" panel are not built.** The issue scope lists "last use with the order" in the table, but the plan and the API (#432) have no per-item last use, and adding a join to every list call was not worth it for one column; the panel is out of scope (FR-WS-26). Follow-up: add `lastUse` to the stock item if Merna wants the column.
- **Quantity text has 1 to 2 decimals, not exactly one.** The plan said "one decimal"; centimetres would be hidden (1.45 m shown as 1.5), so metres show one decimal minimum and two at most. Entry accepts two decimals.
- **One `MovementDialog` for purchase, use and adjust** instead of three dialogs: the three differ by two fields, so one component with a `kind` avoids copies (jscpd). The use dialog serves both the stock row (item chosen, pick the order) and the order page (order chosen, pick the item).
- **No separate `StockSummaryHeader` / `use-stock-summary.ts`**: the heading is `StockHeading`, the summary hook lives in `use-stock.ts` next to the other readers.
- **The order picker is loaded by the orders feature** (`features/orders/OrderStockSection.tsx`: `StockWithOrders`, `OrderStockSection`) and handed to the stock screen as `orders`, because depcruise forbids a stock to orders import and the order page needs the stock dialog (same slot pattern as #437).
- **Helpers live in `packages/utils/src/stock-quantity.ts`** (`stockDisplayQuantity`, `parseScaledNumber`, `isLowStock`) with a property test for the metre/centimetre round trip, as the plan's risk item asked.
- **The API answer for the order page carries the item name** (`itemName`, `itemColour`, `itemUnit`) so archived items still show their name; the plan only named the movement fields.

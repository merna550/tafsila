# Plan #432 · Fabric stock: items, purchases and use on an order (API)

Plan comment: [issue #432](https://github.com/merna550/tafsila/issues/432) (same text as below).

**Approach.** `stock_items` + append-only `stock_movements`; a DB trigger applies each movement to the item quantity in the same transaction with a row lock and refuses going below 0. Routes follow the #428 shape.

**Files**

- `supabase/migrations/<ts>_workshop_stock.sql`: tables (composite FK to orders for `order_id`), `quantity >= 0` check, `archived_at`, RLS with `workshop_can(owner_id,'stock')`; movements insert-only policy (no update/delete); trigger `private.apply_stock_movement` raising `STOCK_NOT_ENOUGH`; delete allowed only when no movements (policy + service check), else archive.
- `packages/schemas/src/stock.ts` (+tests); `ports/stock-repository.ts`, adapter, `services/stock.ts`, `routes/stock.ts`; wire in `container.ts`/`app.ts`.
- Summary query: count, low items (`quantity <= low_at`), value = sum of quantity x cost (cm items: cost per metre x cm/100, integer piastres rounded half-up), computed in SQL function `private.stock_summary(owner)`; value is omitted for members without `money` (the team issue adds the check; this PR returns it only when `workshop_can(owner,'money')` is true).
- Errors: `STOCK_NOT_ENOUGH` 409, `STOCK_ITEM_NOT_FOUND` 404, `STOCK_ITEM_HAS_MOVEMENTS` 409.
- OpenAPI, Postman, seed (3 items, one low), tutorial, SRS FR-WS-25, errors.md, ADR.

**Reuse.** Same layering and wiring as #428; piastre/rounding helper in `packages/utils` (add only a `stockValuePiastres` pure function with tests); `private.workshop_can`. Created: stock tables (none exist).
**Decisions (ADR-432).** Quantity is an integer in the item's unit; adjust movements carry the signed delta and a mandatory note; a `use` movement links an order (404 if it is another owner's order).

**Tests.** pgTAP: quantity follows movements; below 0 rejected; movements immutable; other owner 404; cost visible per permission. Unit: value rounding property test (fast-check). Route integration: purchase/use/adjust, 409, delete vs archive, filters `kind`/`q`. Manual TCs: TC-STK-432-01..03.
**Risks.** Concurrent uses: row lock in trigger. Size M, build:sonnet, needs-interactive no.

## Deviations

- The summary is computed in TypeScript from the item list (`getStockSummary`, `stockValuePiastres`), not by `private.stock_summary`: a private function is closed to `authenticated`, and the per-workshop item list is small. The `money` check is `private.workshop_can(owner, 'money')` called from the repository.
- Added `STOCK_ITEM_ARCHIVED` (409) and `GET /api/stock/{id}/movements` (the history that proves one movement per change). Archiving is `PATCH archived: true`; `DELETE` with movements answers `STOCK_ITEM_HAS_MOVEMENTS`.
- A purchase with a unit cost also updates the item's current cost (ADR-432 point 2).
- Insert is granted on all columns of both tables because Drizzle lists every column (DEFAULT for unset ones); a guard trigger and the movement trigger fix `quantity`, `at` and `by`.
- pgTAP (`workshop-stock.test.sql`) and the local db test run on CI only (no Docker here).

# Plan #518 · Pick fabric and lining from stock in the order form

**Approach.** The order keeps `fabricNote` / `liningNote` as the text everybody reads (order page, client approval snapshot, change log). Next to each we add a **nullable link to the stock item it was picked from**: `fabricItemId`, `liningItemId`. Picking an item writes its label (`Name · Colour`) into the text and sets the link; typing by hand clears the link. **No stock is deducted**; that stays the "use on an order" movement (ADR-432, ADR-440). One self-contained `StockItemPicker` in the stock feature (editable combobox + the existing add dialog) serves both the order form and the change-request dialog.

**Why a link and not only text.** The pricing prefill (`services/order-quotes.ts` `stockCost`) finds the unit cost by comparing the note with the item _name_, so the text "Satin · Navy" would lose the cost, and two colours of one fabric are ambiguous. A link fixes both, and a later deduction feature can use it. Existing orders have a null link and behave as today.

### Database: `supabase/migrations/20261227120000_order_stock_items.sql` (additive, no backfill)

- `orders.fabric_item_id uuid`, `orders.lining_item_id uuid`, both nullable.
- Two same-owner composite foreign keys (the ADR-427 pattern): `(fabric_item_id, owner_id)` → `stock_items (id, owner_id)` `on delete set null (fabric_item_id)`; the same for lining. Another workshop's item is refused by the database.
- **RLS and grants: no change.** `orders` is reached through its existing policies (permission `orders`) with table-level grants, so new columns are covered; `stock_items` stays behind `stock`.
- `create or replace private.create_order_change_request` with the **same signature** (grants stay). Copy the current body from `20261226120000`; the only addition to the `update` is: when `p_changes ? 'fabricNote'`, `fabric_item_id = (p_changes->>'fabricItemId')::uuid` (null when absent, so an old link never sits next to a new text); the same for lining. The event and the snapshot are unchanged: ids never reach the client's page.

### API contract (existing endpoints only)

- `Order`: `fabricItemId`, `liningItemId`: uuid, nullable.
- `POST /api/orders`: both optional; an item id without its note → 400.
- `PATCH /api/orders/{id}`: both optional and nullable. Rules, in one pure domain function:
  - the note changes and no item id is sent → the link is cleared (safe for older callers);
  - the note is null → the link is cleared;
  - a non-null item id while the resulting note is empty → 400.
- `POST .../change-requests`: `changes.fabricItemId` / `liningItemId` optional, valid only together with their note; an id alone is not a change.
- Item check (create, PATCH, change request), done **only when the id differs from the stored one**, so editing an order whose item was archived later still works: `stock.get` as the caller → missing or another workshop's = `STOCK_ITEM_NOT_FOUND` (404); archived = `STOCK_ITEM_ARCHIVED`; wrong kind (e.g. a lining as fabric) = `ValidationError` (400). No new error code.
- `APPROVED_LOCKED_FIELDS` stays as is: the client approved the text. A changed text on an approved order is still `CHANGE_REQUEST_REQUIRED`.
- Pricing prefill: use the linked item's cost first (also when it is archived, through `stock.get`); otherwise match the note against the name **or** the label.

### Files: create

| File                                                                                                                                                                                                                                                                                                 | Checked first, why it does not fit                                                                                                                                               |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the migration above                                                                                                                                                                                                                                                                                  |                                                                                                                                                                                  |
| `packages/ui/src/combobox.tsx`, `combobox.test.tsx`, `combobox.stories.tsx`                                                                                                                                                                                                                          | `Select` (Radix) accepts no free text; the `<datalist>` used for garment types cannot show a second line, report an id or hold an action                                         |
| `packages/utils/src/stock-label.ts` + test: `stockItemLabel({name, colour})`                                                                                                                                                                                                                         | `itemLabel` is private in `MovementDialogView.tsx` and the same join is repeated in `StockTable`, `LowStockBanner`, `OrderStockCard`; the API needs it too. Replace those copies |
| `packages/api/src/domain/order-stock-link.ts` + test: the link rules above                                                                                                                                                                                                                           | nothing like it; `change-request-guard.ts` is about approval                                                                                                                     |
| `packages/api/src/services/order-stock-items.ts`: `assertStockItemUsable(deps, ctx, id, kind)`                                                                                                                                                                                                       | `services/stock.ts` only checks existence before a movement; shared by `orders.ts` and `order-approvals.ts`                                                                      |
| `apps/web/src/features/stock/StockItemPicker.tsx`, `model/picker-options.ts` + test                                                                                                                                                                                                                  | no picker exists; `MovementDialog` uses a plain `Select`                                                                                                                         |
| `apps/web/src/features/orders/components/OrderFabricFields.tsx`                                                                                                                                                                                                                                      | moves the two inputs out of `OrderFormDialog.tsx`, already about 290 lines                                                                                                       |
| `supabase/tests/database/order-stock-items.test.sql`, `apps/web/e2e/order-stock-picker.spec.ts`, `docs/decisions/518-order-stock-link.md`, `docs/test-cases/ui/518-order-stock-picker.md`, `docs/test-cases/api/518-order-stock-link.md`, `docs/plans/518-order-stock-picker.md`, learning-log entry |                                                                                                                                                                                  |

### Files: change

- **schemas:** `order.ts`, `order-change-request.ts` and their tests.
- **api:** `adapters/supabase/schema.ts` (orders columns), `adapters/supabase/order-repository.ts` (`toOrder`), `adapters/memory/order-rows.ts` (`toOrder` through `liveLink`, `newOrderRow`), `adapters/memory/order-approval-repository.ts` (apply the ids), `services/orders.ts` (`OrderDeps` gains `stock`; the container already has it), `services/order-approvals.ts`, `services/order-quotes.ts`, route tests; regenerate `openapi.json`, update the Postman collection and `postman/journey.json`.
- **ui:** `index.ts`; `modal-frame.tsx` (Escape, see risks).
- **web stock:** `AddItemDialog.tsx`, `components/AddItemDialogView.tsx`, `hooks/use-item-form.ts`: optional `initial` (`kind`, `name`) and `onCreated(item)`; `index.ts` exports `StockItemPicker`; use `stockItemLabel`.
- **web orders:** `components/OrderFormDialog.tsx`, `components/OrderStockCard.tsx` (label), `hooks/use-order-form.ts` (`FIELDS`), `model/order-form.schema.ts` (two id fields, `orderToForm`, both bodies), `model/order-defaults.ts` and tests.
- **web order-approval:** `components/ChangeRequestFields.tsx` (fabric and lining leave `LINE_FIELDS`), `model/change-request.ts` and test. Send the id only when its text really changed.
- **mocks that return an order:** `e2e/support/approval-mock.ts`, `e2e/fitting.spec.ts`, `e2e/pricing.spec.ts` (the client parses the response, so the new fields must be there).
- `messages/{ar,en}.json` (under `stock.picker`), `supabase/seed.sql` (link one seeded order to the seeded crepe), `CONTEXT_MAP.md` row.

### Behaviour of the picker

- `StockItemPicker({ control, kind: "fabric" | "lining", text, itemId, onChange({ text, itemId }), dir })`, always inside a `FormField`. Data: existing `useStockItems(kind, "")`, filtered on the client by name and colour. No new endpoint.
- Each option: label, then the remaining quantity from `useQuantityText`. An item with 0 left stays selectable and says so (a new item always starts at 0).
- Last row "Add to stock" (or "Add «typed text» to stock") when the stock has no item of that kind or the text matches nothing. It opens `AddItemDialog` with kind and name prefilled; on save the new item is selected and the order form keeps everything already typed. Cancel changes nothing.
- When linked, a line under the field says "From stock" and the remaining quantity (only "From stock" if the item is archived).
- Typed text that equals an item name is not linked silently; only an explicit pick links.
- If the stock request fails or is refused, the field works as plain text. It never blocks saving an order.

### Reuse

`FormField`, `Input` styles (`FIELD_BASE`), `Sheet`, `Dialog`, icons; `AddItemDialog`, `useStockItems`, `useCreateStockItem` (already refreshes the lists), `useQuantityText`; `StockRepository.get`; `liveLink`; error codes `STOCK_ITEM_NOT_FOUND` and `STOCK_ITEM_ARCHIVED`. Import direction stays orders → stock and order-approval → stock, only through `features/stock/index.ts` (ADR-440: stock never imports orders).

### Tests

- **Unit:** `stockItemLabel` ("Satin", null → "Satin"; "Satin", "Navy" → "Satin · Navy"; longest name and colour, 120 + 60, fits the 200-character note). Link rules: note changed without id → null; note null → null; same note, no id → untouched; id without note → error. `picker-options`: "nav" finds "Satin · Navy"; "xyz" → only the add row; empty list → add row. Form model: pick → both keys in the body; type after a pick → `fabricItemId: null` in PATCH and absent in POST. Change request: text equal to the order's plus another id → no change.
- **Component (`Combobox`):** arrows, Enter, Escape, Tab; `aria-expanded` / `aria-activedescendant`; Enter on an open list does not submit the form; free text is kept on blur; RTL. `AddItemDialog` inside a form: saving it does not submit the outer form.
- **API integration:** create, read, PATCH and clear the link; another workshop's item 404; archived new link refused; unchanged archived link accepted; lining id as fabric 400; old bodies without ids unchanged; change request sets or clears the link and the public approval payload contains no item id; pricing prefill takes the cost of the linked "Satin · Navy" when a "Satin · Red" with another cost exists.
- **pgTAP:** cross-owner link refused; deleting an item without movements clears only the link and keeps the text and `owner_id`; the change-request function sets and clears the link; account deletion still works.
- **e2e (ar and en):** (1) existing item → pick it → save → the order page shows it and edit shows it selected; its stock quantity is unchanged. (2) Empty stock → "Add to stock" → save → selected, client and title still filled → save the order. (3) Free text saves as before.
- **Visual:** story snapshots of the open combobox (LTR, RTL); PR screenshots of the drawer, ar/en × desktop/mobile.

**Manual cases (draft):** TC-UI-518-01 pick a fabric; -02 pick a lining (only linings listed); -03 filter by colour; -04 empty stock → add → selected; -05 nothing matches → add with the name prefilled; -06 cancel the add dialog; -07 free text; -08 edit an older text-only order; -09 change the text after a pick (link line disappears); -10 item with 0 left; -11 change request with a stock fabric; -12 archived item on an existing order; -13 keyboard only; -14 Arabic RTL on a phone. TC-API-518-01 another workshop's item; -02 wrong kind; -03 link cleared on note change.

### Docs

SRS FR-WS-05 (two fields, picker), FR-WS-23 (cost from the linked item), FR-WS-25 (picking does not deduct); decision file 518; `docs/frontend/design-system.md` ("Which component for what": Combobox); tutorials `workshop-orders.md` and `workshop-pricing.md`; `seed-data.md`.

### Risks

- **Nested form.** `AddItemDialog` is a portal, but React events bubble through it, so its submit would also submit the order. `AddItemDialogView` must call `event.stopPropagation()` in `onSubmit`; covered by the component test.
- **Escape closes the whole drawer.** Radix listens on `document` in the capture phase, so the input cannot stop it. `ModalFrame` gets `onEscapeKeyDown` that prevents the close when the target is a combobox with `aria-expanded="true"`; the first Escape closes the list, the second the drawer.
- **List clipped or not scrollable in the drawer.** Render it inline (absolute under the input, own scroll, `scrollIntoView({ block: "nearest" })`), not in a portal, because the modal's scroll lock blocks portals outside it. No new dependency.
- **Stale link.** Every writer of the note (create, PATCH, change request) sets the link too; "accept incoming request" and "apply quote" do not touch the note.
- **Deploy order.** The migration must run before the API that selects the columns (normal order; additive, so the old API keeps working).
- **Overlap** with the open UI issues #515–#517 in `packages/ui`: build on the latest `main`; if #516 lands first, use its button parts for the add row.

### Decisions (to be written in `docs/decisions/518-order-stock-link.md`)

1. Text is the agreed value, the link is a nullable helper; same-owner composite foreign key, set null on delete.
2. Picking never deducts or reserves stock.
3. Only an explicit pick links; editing the text unlinks.
4. The change-request dialog is **in scope** (same picker, small addition to the function).
5. The add dialog keeps its fields: a new item starts at 0 and the purchase is recorded on the stock screen as today.

**Size M** (upper end), **build:sonnet** stays: every pattern already exists in the repo and the three tricky spots are spelled out above. `needs-interactive`: no. No paid service, no new package. **No question for Merna.**

## Deviations

- The `Combobox` is tested through a pure key function (`combobox-keys.ts`) and static markup: the repo has no DOM test environment, so keyboard, RTL and the nested add dialog are covered by `e2e/order-stock-picker.spec.ts`. No Combobox story or story snapshot: a snapshot needs a baseline image made on the CI image (Docker, ADR-99), unavailable here, and a story cannot show the list open without interaction. The open list is covered by the e2e spec.

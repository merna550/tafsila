# ADR-518 · 2026-12-27 · An order's fabric and lining link to stock items by a nullable id; the text stays the agreed value

## Context

The order form took fabric and lining as free text. Merna wants to pick them from the stock when the item exists, and to add one to the stock when it does not (ADR-432 stock, ADR-440 the order page's "use from stock"). The pricing prefill compared the note with an item name, which loses the cost when the text is "Satin · Navy" and cannot tell two colours of one fabric apart.

## Decision

1. The order keeps `fabricNote` and `liningNote` as the text everyone reads (order page, client approval snapshot, change log). Next to each it holds a nullable link to the stock item it was picked from: `fabricItemId`, `liningItemId` (same-owner composite foreign key, `on delete set null`, the ADR-427 pattern). The text is the agreed value; the link is a helper.
2. Picking never deducts or reserves stock. Using cloth on an order stays the "use" movement of ADR-432.
3. Only an explicit pick links. Typing over the text, clearing it, or sending a new text without an id clears the link; a text typed to equal an item's name is not linked silently.
4. The item is checked only when the id changes (own workshop, not archived, right kind), so an order whose item was archived later still saves. No new error code: `STOCK_ITEM_NOT_FOUND`, `STOCK_ITEM_ARCHIVED`, and a 400 for the wrong kind.
5. The change-request dialog (ADR-452) uses the same picker. The id travels with a changed text only, is not part of the client's snapshot and never reaches the client's page.
6. The add dialog keeps its fields: a new item starts at 0 and the purchase is recorded on the stock screen as today.
7. The pricing prefill takes the linked item's cost first (also when archived), else matches the note with an item's name or its "Name · Colour" label.

## Reason

Text-only keeps every existing reader and older orders working; the link fixes the pricing lookup and prepares a later "deduct on use" without a backfill. Cheap to reverse: two nullable columns.

## Alternatives

Replace the text by the link (breaks the client's frozen snapshot and older orders); deduct on pick (a pick is a plan, not a use, and stock must never go below 0 by a guess); a new endpoint for the picker (the existing list is enough).

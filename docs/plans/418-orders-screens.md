# Plan #418 · Orders screens

Depends on the Orders API ([#417](https://github.com/merna550/tafsila/issues/417), [ADR-417](../decisions/417-orders-model.md)). Canvas boards: `Orders`, `OrderDetail`, `NewOrder`, `StageChange`, `RecordPayment` (`docs/design/workshop-canvas/renders/`).

**What is built:** feature `apps/web/src/features/orders` (model, hooks, components) and the routes `/orders` (six-stage board, new-order dialog) and `/orders/[id]` (stage track, piece card, account card, edit, stage change, record payment, delete). The sidebar gets an "Orders" entry; `/orders` joins `WORKSHOP_PATHS`. Colours come only from the `order-*` and `late-*` tokens. A dev gallery with sample orders lives at `/dev/workshop/orders`.

## Deviations

- **No drag and drop.** The board moves an order through the "Move to another stage" dialog on its page; dragging needs a library and a touch design of its own.
- **No list view, no team filter, no incoming-orders banner, no linked pattern, no client phone, no payment history.** None has data yet (#410 plans payments history, team and reports). A payment records the amount received now and adds it to `paid`.
- **"Late" is derived** on screen from the due date; it is not stored.
- Money is typed in pounds and stored in piastres.

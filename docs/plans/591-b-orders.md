# 591-b: UI fidelity pass, orders screens

Part of #591. Group B: orders board, orders list, order detail, stage change dialog. Targets (Merna's correction: the screenshots in the scratchpad `ref/live/` are the look she wants; where they differ from a render, the screenshot wins): `orders-board.png`, `orders-list.png`, `order-detail.png`, `stage-change.png`, with the renders `Orders`, `OrderDetail`, `StageChange` as the second source. Tokens, fonts and `packages/ui` are not touched (#592 switches them app-wide).

## Differences closed

- Board: the header holds "New order" and a "Show list / Show board" button (was a segmented control in its own row); columns share the width, with a count pill, a colour rule under the heading and a "No orders" note when empty; cards drop the coloured top edge and show a tile, title, client, a dashed rule, number and due date ("Today" and late dates highlighted), and the remaining amount (or "Paid" with the price).
- List: one card with a stage filter ("All stages (n)") and a search box with an icon; rows show the number in a dashed chip, a tile with title and garment and fabric, the client with an avatar, the stage name with six marks, the due date with "in n days / n days late", and the remaining amount with a paid bar and the price.
- Order detail: one header card with the tile, title, "client · due date", the actions and, under a rule, the numbered stepper with the date of each reached stage; delete moved into a "more" menu; edit is a link on the piece card; the pricing link sits beside the account title; the account card shows the remaining amount large, a full-width primary "Record a payment" and the payments as a short list (void link per payment) inside the card; the client card is one row (avatar, name, phone, "Profile" link) with the measurements link under it.
- Stage dialog: "Move order", number and piece as the subtitle, one row per stage with its colour dot, the current and the next stage tagged, the next stage preselected, and a primary "Move to X" button first. The three e2e specs that pick a stage now click the radio.

## Deviations

- Photos, stock and linked pattern stay separate cards on the detail page; the screenshot joins them in one card with rules.
- The list has no page numbers (the table has no pagination yet); it shows "Showing n of n orders". The row "..." menu is not drawn (no row actions exist).
- Garment tiles use one generic dress outline in the stage colour: the app has no garment-type icons, and none were invented. The client profile's order list (`OrdersListView`) is unchanged.
- The render's before-move checklist, WhatsApp message, team filter, assignee and pattern thumbnail have no data or feature behind them and are not drawn.
- The detail page no longer shows the paid progress bar (the screenshot has none); the list rows do.

## Unverified

The app was not run here (no backend), so every item is aligned by reading the code against the screenshots, not by looking at the result. Checked only: types, unit tests; e2e specs edited but not run.

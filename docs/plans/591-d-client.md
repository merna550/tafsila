# 591 group D: client profile (overview tab)

Part of #591. Target: Merna's screenshot `ref/live/client-profile.png` (it wins over the render `ClientProfile.desktop.png`, per her correction).

## Differences found and fixed

- Header: name and avatar row with the actions at the other end (order, WhatsApp, report, pattern link, "..." menu with edit and delete); a dashed divider and a row of figures under it (paid, remaining now, average order, orders). The old "account with her" card is gone from the overview.
- Key measurements: dotted-leader rows (label, dots, value) beside a body outline, "new measurements" link in the card header, "last measured ... · set name" line with the "all measurements" link.
- Overview layout: measurements on the wide side; orders and designs stacked on the other side.
- Orders card: rows with piece, due date and stage chip, "All" link.
- Designs card: "New pattern for her" button in the header, rows with date and an "Open" link.
- Patterns tab shows its count.

## Deviations

- Tokens, fonts and shared styling belong to #592 and were not touched.
- The report link stays a visible button (the screenshot has only two buttons and the menu); the pattern link too.
- The screenshot's icon tiles on order and design rows are not drawn (no matching icons in the shared set).
- The body outline is a fixed drawing with chest, waist and hip lines dashed.
- Notes appear in a small card only when she has notes (the screenshot shows none).
- "All" on the orders card goes to the orders board (it has no per-client filter).

## Unverified

The app was not run here; aligned by reading the code against the screenshot. 390 px relies on wrapping flex rows and a hidden outline.

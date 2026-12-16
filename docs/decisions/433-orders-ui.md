# ADR-433 · 2026-12-16 · Orders UI: client-side list, static suggestions, photo link

**Context:** #433 puts the new order data (#425, #427) on screen: a richer new-order drawer, a board / list switch and a dated stage track with the linked pattern.

**Decision:**

- The list view has no server paging yet: it filters the 100 orders the board already loads, by number (with or without `#`), piece, garment type and client. The reports issue revisits it.
- Garment type suggestions are a static list in `messages` (`orders.garments`), not a table; the field accepts any text.
- "From a photo" is only a link to the existing upload flow (`/designs/new/photos`); it does not link anything to the order.
- The fitting date is stored as the order's next appointment at 12:00 Cairo winter time (`+02:00`), which stays on the same Cairo day all year.
- The stage track shows, for each stage up to the current one, the last time the order entered it (from `GET /api/orders/{id}/events`); a stage with no event shows a dash.
- The view choice lives in the address (`?view=list`), written with `history.replaceState`, so a refresh and a shared link keep it.
- The workshop brand scope is also set on `<body>` while the shell is mounted, so portal overlays (drawer, dialogs, menus) are indigo too.

**Reason:** smallest change that matches the boards with the data we have; each point is cheap to change later.

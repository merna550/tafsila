# Screenshots for #433 (Orders UI)

Taken with Playwright (chromium, deviceScaleFactor 1) against the dev routes `/dev/workshop/orders/live` and `/dev/workshop/orders/[id]`, which render the real screens in the workshop frame; the API is mocked in the script (nine sample orders, one with a linked pattern). Desktop is 1280 px wide, mobile 390 px. Files are `<view>.<ar|en>.<desktop|mobile>.png`.

| View             | Files                                     |
| ---------------- | ----------------------------------------- |
| Board            | `board.*`                                 |
| List             | `list.*`, `list-search.*` (search "1042") |
| New-order drawer | `new-order.*`                             |
| Order page       | `order.*` (mobile is full page)           |

Compared with `docs/design/workshop-canvas/renders/` (Orders, NewOrder, OrderDetail): same block order and structure. Known differences: no pattern thumbnail on the pattern card; no "responsible" field or block (team UI issue); board column titles are not tinted; the order header has Delete / Edit / Move-stage buttons instead of the board's two (they exist already); sidebar entries are the shell's current ones.

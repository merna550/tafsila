# Screenshots for #440 (Fabric stock screen and use on an order)

Taken with Playwright (chromium) against the dev routes `/dev/workshop/stock` (list and dialogs) and `/dev/workshop/orders/<id>` (order page card), which render the real screens in the workshop frame; the API is mocked in the script (six items, two orders, two uses; the "use" dialog is shown with a mocked 409 `STOCK_NOT_ENOUGH`). Desktop is 1280 px wide, mobile 390 px. Files are `<view>.<ar|en>.<desktop|mobile>.png`.

| View                         | Files                                                                                                              |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| List with summary and banner | `list.*`, `low-banner.*`                                                                                           |
| Dialogs                      | `dialog-add.*`, `dialog-purchase.*`, `dialog-adjust.*` (shows the "reason required" error), `dialog-use-refused.*` |
| Order page card              | `order-card.*`                                                                                                     |

Compared with `docs/design/workshop-canvas/renders/FabricStock.desktop.png` and `.mobile.png`. Same title and summary line, amber low-stock banner, kind tabs with the count on "All", search, columns (item with swatch, width, remaining in red when low, cost, place), cards under 640 px. Known differences:

- The sidebar is the shell's current one (entry "Fabric stock" in the workshop section; no payments, reports or "tools" group yet). Digits are Western in Arabic, as the rules say.
- The swatch is a tinted tile with the first letter of the colour name (no colour-name-to-colour map exists), not the real colour.
- The "last use" column and the "leftovers: what they can still make" panel are not built (no API field; the panel is FR-WS-26, out of scope).
- Each row has text buttons (purchase, use, adjust, hide) instead of a clean row; the render shows none. In English they wrap to two lines.
- The page title is "Fabric and leftovers" / "القماش والبواقي"; the low banner lists name and remaining but not the "needs a new order" sentence.
- The table header is the shared `Table` grey, not white.
- Dev overlay badges are hidden in the screenshots.

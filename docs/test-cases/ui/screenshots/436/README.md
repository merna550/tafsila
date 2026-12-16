# Screenshots for #436 (Order photos)

Taken with Playwright (chromium, deviceScaleFactor 1) against the dev route `/dev/workshop/orders/[id]`, which renders the real order page in the workshop frame; the API is mocked in the script (one order, photos drawn as coloured placeholders). Desktop is 1280 px wide, mobile 390 px (full page). Files are `<view>.<ar|en>.<desktop|mobile>.png`. The orange "Insight" badge is the Next.js dev overlay, not the app.

| View                           | Files     |
| ------------------------------ | --------- |
| No photos (empty hint)         | `empty.*` |
| Four photos                    | `strip.*` |
| Six photos (add button is off) | `full.*`  |

Compared with `docs/design/workshop-canvas/renders/OrderDetail.desktop.png`: the board has no photos block, so the card is new. It uses the same card, title and spacing as the piece and pattern cards and sits under the piece card in the wide column. Known differences from the render (all from #433, not from this issue): no pattern thumbnail, no "responsible" field, extra Delete / Edit buttons, sidebar entries are the shell's current ones.

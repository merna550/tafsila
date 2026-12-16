# Screenshots for #443 (Ready size from a chart in the new-order drawer)

Taken with Playwright (Chrome, Africa/Cairo) against the dev route `/dev/workshop/orders/live`, which renders the real orders screen in the workshop frame; the API is mocked in the script (one client, one chart of five sizes, and a mocked 422 `MEASUREMENTS_INVALID` for the rule error). Desktop is 1280 px wide, mobile 390 px. Files are `<view>.<ar|en>.<desktop|mobile>.png`.

| View                                                 | Files                 |
| ---------------------------------------------------- | --------------------- |
| Drawer with the saved-measurements choice (default)  | `drawer-saved.*`      |
| Drawer with "ready size from a chart" filled in      | `drawer-chart.*`      |
| Inline rule error under the changed value after save | `drawer-rule-error.*` |

Compared with `docs/design/workshop-canvas/renders/NewOrder.desktop.png`. The measurements choice sits between the pattern choice and the money fields, as in the render, with the chart, size and one changed value under it. Known differences:

- The choices are the shared option cards (the same as the pattern choice above them), not the small radio rows of the render; the render's third row "take new measurements now" is not built (it is the client's measurements form).
- The render shows the drawer without the garment-type suggestion list and with a "responsible" field; neither exists yet (team roles are #442).
- The changed value shows the chart's own value as a hint ("In the chart: 58 cm") and the engine's rule message in the page language under the box.

# Screenshots for #439 (Profile and portfolio screens)

Taken with Playwright (chromium) against the dev route `/dev/workshop/profile`, which renders the real screen in the workshop frame; the API is mocked in the script (a profile, stats 412 / 94% / 147, four portfolio photos shown as tinted placeholders, four delivered orders with photos for the dialog). Desktop is 1280 px wide, mobile 390 px. Files are `<view>.<ar|en>.<desktop|mobile>.png`: `profile.*` (whole page), `portfolio-grid.*`, `pick-dialog.*` (three photos ticked).

Compared with `docs/design/workshop-canvas/renders/Profile.desktop.png`, `Profile.mobile.png` and `PortfolioPick.desktop.png`. Same structure: header with the "not published" chip and Save, dark identity card with the three stats and the "computed, not editable" note, "About the workshop" card, portfolio card with an add tile, disabled market card; the dialog has selectable photo tiles, an upload control, a confirmation and a footer with the count. Known differences:

- The sidebar is the shell's current one (no home, payments, reports, tools or team entries yet).
- The identity card shows no avatar image, the initial only; the badges are years of experience and bulk orders (no "workshop of N people": team is #442).
- Specialties are toggle chips plus an "add a specialty" field (the render has chips only); price range and lead time are two numeric fields each (from, to), not one text.
- The about card also holds the workshop name, area, years, bulk switch and the request link switch with its slug (hidden when `REQUEST_LINK_PUBLIC_ENABLED` is off); the render shows fewer fields.
- The portfolio tiles have remove and earlier/later buttons (the render has none) and the count line.
- The dialog does not hide faces or client names automatically (ADR-410 point 8): a confirmation checkbox "no face shows, or the client agreed" replaces that checkbox and is required. Tiles show the order title and an optional caption field once ticked; no dates; the upload is a button, not a dashed drop zone.
- The not-published chip is outlined, not filled. Digits are Western in Arabic, as the rules say.

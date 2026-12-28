# ADR-536 · 2026-12-28 · Ready size hides the custom boxes; size chart opens in a new tab

- Issue: #536. Date: 2026-12-28.
- In "from a ready size" mode the custom measurement groups are hidden; the "Custom measurements" tab shows them with the size's values (switching forgets the size label, as before). A set that already has boxes adjusted from its size keeps the groups visible so they stay editable.
- The size chart link opens `/size-charts` in a new tab: the form state stays in the page with no draft store or return-URL code; "back" is closing the tab. Cheap to reverse.
- The raw chart name is developer data and is no longer printed under the picker.
- The tips figure is a dress-form SVG (tokens only); the highlight follows the focused box and stays on blur.

# ADR-519 · 2026-12-27 · Row action menu, chips and the button guard

Issue: #519 · Part of M10 (ADR-410) · Builds on ADR-515 and ADR-516

1. **`ActionMenu`** (new in `@tafsila/ui`) is a three-dots `IconButton` that opens a Radix dropdown menu (new dependency `@radix-ui/react-dropdown-menu`, free). `Select` is a value picker and did not fit. Entries take an optional `ariaLabel`, so a row's menu entry keeps its full name ("Hide Satin"). `dir` is passed by the caller (`useDirection`), because the menu renders in a portal outside the page's `dir`.
2. **Row actions:** one visible `text` button for the most used action, the rest in the menu. Stock: "Purchase" visible; "Use", "Adjust", "Hide" (danger) in the menu. Fabrics and rules: "Edit" stays a link or button, "Delete" is in the menu and still opens the confirm dialog.
3. **Chips:** every toggle pill is `Chip` (`KindChips`, `PeriodPresets`, `SizePicker`, `AboutCard`, `LevelPicker`, the piece list). Where the control is a radio, the caller passes `role="radio"`, `aria-checked` and `aria-pressed={undefined}`; `Chip` stays a plain toggle. `Chip` gained the disabled look.
4. **Also shared:** `PhotoRemoveButton` and `AddTile` replace five copies of the round "x" on a photo and three dashed add tiles; `SegmentedControl` options can be `disabled` (language and units in Settings now use it).
5. **Guard:** `no-restricted-syntax` selector `<button className>` for `apps/web/src` (`eslint-rules/frontend.mjs`). Exempt files are listed with a reason in `eslint-rules/button-allowlist.mjs` (8 files: whole-row or card buttons, controls on dark surfaces, colour swatches). The rule test is `scripts/button-guard.test.mjs` (it lives in `scripts/` because that is the folder `pnpm test:docs` runs).
6. **Tables:** none of the six hand-built tables moves to `Table`: `SizeGrid` (merged group rows), `SizeChartTable` and `AutoGradeDialog` (cells are inputs), `SheetTable` (printable statement with its own print look), `PiecePanel` (compact viewer panel), `MonthlyCollectedChart` (visually hidden text alternative of a chart).

_Item 6 is superseded by [ADR-560](560-shared-table.md): the shared table now covers these six._

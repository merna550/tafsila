# Plan #519 (copy of the plan comment)

## Plan (#519): chips, row action menu, tables, lint guard

**Order:** build after #515 and #516 are merged (uses `Chip`, `ButtonLink`, `text` variant, soft surfaces). Independent of #517, #520, #521.

### Approach

Four steps, one commit each: (1) `ActionMenu`, (2) chips, (3) row actions and tables, (4) lint guard last so the allow-list is as short as possible. Board target (Style, section 2): max four button looks per screen, one primary; row actions = one `text` button plus a menu.

### Reuse

- `Chip` (`packages/ui/src/chip.tsx`, from #516): used for `AboutCard`, `KindChips`, `SizePicker`, `PeriodPresets`. No chip is created here.
- `Button variant="text"` (#516) for the main row action; `IconButton` (`packages/ui/src/icon-button.tsx`) as the menu trigger.
- `Table` / `TableColumn` (`packages/ui/src/table.tsx`) already used by `StockTable`, `FabricsTable`, `RulesTable`; they keep it.
- `SegmentedControl` stays (grouped track, not a standalone chip).
- **Create `ActionMenu`**: checked `packages/ui/src` and `select.tsx`: Select is a value picker (Radix Select, no actions, no `role=menu`), so it does not fit. Radix dropdown-menu is not installed: add dependency `@radix-ui/react-dropdown-menu` (free, same family as the other Radix packages; lockfile changes).
- **Create `MoreIcon`** in `packages/ui/src/icons.tsx`: icons.tsx has only Check, ChevronDown, Close, ChevronEnd, Plus, Search.
- Lint rule: extend the existing `eslint-rules/frontend.mjs` (`no-restricted-syntax` entries, already wired for `apps/web/src` and `packages/ui/src`); no second mechanism.

### Files

Create: `packages/ui/src/action-menu.tsx`, `action-menu.test.tsx`, `action-menu.stories.tsx`; `eslint-rules/button-guard.test.mjs` (rule test); `eslint-rules/button-allowlist.mjs` (list of `{file, reason}`).
Change:

- `packages/ui/src/icons.tsx` (`MoreIcon`), `index.ts` (export `ActionMenu`), `packages/ui/package.json` (dependency).
- `ActionMenu` API: `label` (accessible name of the trigger, translated), `items: {key, label, onSelect, tone?: "danger"}[]`, `dir`, optional `className`. Popup uses `shadow-popover` and `border-line` (#515), `data-state` animation classes are added by #517 if merged (not required). Items `min-h-11`; Radix gives arrow keys, Escape, typeahead, RTL.
- `apps/web/src/features/stock/components/StockTable.tsx` (`RowActions`: main action "purchase" as `Button text`, the other three in `ActionMenu`; each keeps `aria-label` `${action}For` with the name; "archive" is `tone: "danger"`).
- `admin-fabrics/components/FabricsTable.tsx`, `RulesTable.tsx`: edit as `text` button, delete in `ActionMenu` (opens the existing confirm dialog, no direct delete).
- Chips: `whatsapp-send/components/KindChips.tsx` (keeps `disabled`), `reports/components/PeriodPresets.tsx`, `measurements/components/SizePicker.tsx` (keeps `role=radio`/`aria-checked`: `Chip` gets no radio role, so SizePicker passes `role` and `aria-checked` through rest props; if `Chip` from #516 does not forward rest props, add that there, noted in the PR), `workshop-profile/components/AboutCard.tsx`.
- Guard sweep: `grep -rn "<button" apps/web/src` (39 files today); each is moved to `Button`, `IconButton`, `Chip` or listed. Likely moves: `DesignRow`, `PhotoTile`, `PhotoGrid`, `LanguageToggle`, `DisplayCard`, `LevelPicker`, `PieceList`, `ReportRow`, `ClientChip`, `ResetNotice`, `SectionNav`, `RequestCard`, `MarginCard`, `SizeChartList` (decide per file by role: toggle -> Chip, action -> Button, card-as-button -> stays listed with reason).
- Tables: hand-built tables found by `grep -rln "<table" apps/web/src`: move to `Table` where columns are plain cells; list the others in the PR with the reason (for example `ResponsiveTable` payments, report statement tables with merged headers).
- `eslint.config.mjs` + `eslint-rules/frontend.mjs`: new `buttonRules` entry `JSXOpeningElement[name.name='button']:has(JSXAttribute[name.name='className'])` with message "Use Button, IconButton or Chip from @tafsila/ui". Apply to `apps/web/src/**` only (ui package is where buttons live); allow-list files get `rules: off` through an override built from `button-allowlist.mjs`. Allow-list keeps raw `<button>` without `className` that only wrap native controls (file picker in `PhotoPicker`, drawing hit areas) plus each remaining `className` one with a one-line reason; goal: under 8 entries.
- `docs/frontend/design-system.md` (ActionMenu, row-action rule, guard and how to add an allow-list entry), `docs/test-cases/ui/519-buttons-part-2.md`, `docs/decisions/519-action-menu-and-button-guard.md`, `docs/SRS.md` NFR UI consistency line.

### Data / API

None.

### Tests

- Unit (ui): `ActionMenu` opens on click and Enter, items have `role=menuitem`, `onSelect` fires and menu closes, Escape closes and returns focus to the trigger, `tone=danger` item has danger text class, trigger has `aria-label`, ArrowDown moves focus (jsdom pointer stubs as in the Select tests).
- Unit (web): `StockTable` row 1 shows one visible button "Purchase" plus a menu trigger named "More actions for <name>"; choosing "Use" calls `onAction("use", item)`; same for fabrics and rules (delete opens the confirm dialog, not delete directly). `KindChips`, `PeriodPresets`, `AboutCard`, `SizePicker`: `aria-pressed`/`aria-checked` toggles, disabled chip not clickable.
- Lint rule test (`eslint-rules/button-guard.test.mjs`, ESLint `RuleTester`/`Linter`): `<button className="x">` in `apps/web/src/a.tsx` fails; `<button type="button">` without className passes; `<Button className>` passes; file in the allow-list passes.
- Guard-on-repo: `pnpm lint` passes with the final allow-list.
- E2E: existing stock, admin fabrics, reports, whatsapp flows green; add Playwright case on stock: open the menu with keyboard (Tab, Enter, ArrowDown, Enter) and archive; check at 390px no horizontal scroll on stock and admin fabrics.
- Visual: story `ActionMenu` (ar/en x desktop/mobile) added via `pnpm --filter @tafsila/ui test:visual:update:docker`; Docker only (same procedure as the #515 plan); if Docker is missing, open as draft and ask Merna.
- Manual: TC-UI-519-01 stock row (one button + menu, keyboard, Arabic), -02 fabrics and rules edit/delete, -03 chips on reports, size picker, WhatsApp kinds, workshop about, -04 count of button looks per screen (max 4) on home, orders, stock, size charts, -05 a new `<button className>` fails `pnpm lint`.

### Risks

- Row labels now hidden in a menu: accessible names kept (tests above) and the most used action stays visible.
- Many files in the sweep: one commit per area; every guard exception named in the PR.
- New dependency: free, same maintainers; no paid step.
- Radix menu in jsdom: reuse the Select test stubs.
- `max-lines` 300 in `StockTable`: split `RowActions` into its own file if it goes over.

### Size / labels

Stays **size:M**, plan:sonnet / build:sonnet. `node scripts/needs-interactive.mjs` on the files: `no`. No `needs:decision` (menu library, allow-list shape and rule scope decided above, written to the decision file). Status label left for Merna.

## Deviations

- **No `ActionMenu` story and no visual snapshot** (the plan asked for one): this build has no Docker, and the PR must not change snapshots. A story and its baselines can be added with the snapshot workflow later.
- **`ActionMenu` unit tests are static-markup tests** (closed trigger, accessible name, `aria-haspopup`): `packages/ui` and `apps/web` have no jsdom or testing-library (the Select tests do not use pointer stubs either). Opening, Enter, End and Escape are covered by the new Playwright case in `e2e/stock.spec.ts`.
- **Rule test lives in `scripts/button-guard.test.mjs`**, not `eslint-rules/`: `pnpm test` only runs vitest on `scripts`.
- **Extra shared pieces to avoid duplication found in the sweep:** `PhotoRemoveButton` and `AddTile` (five copies of the round remove badge, three dashed add tiles), `useDirection` in `shared/i18n`, an optional `disabled` on `SegmentedControl` options, `ariaLabel` on `ActionMenu` items, and the disabled look on `Chip`. `LanguageToggle` and the units control now use `SegmentedControl`.
- **No table moved to `Table`:** all six hand-built tables are named with the reason in `docs/decisions/519-action-menu-and-button-guard.md`.
- Allow-list has 8 files (goal was under 8).

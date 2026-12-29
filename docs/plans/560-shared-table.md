## Plan: one shared table (#560)

**Approval.** Merna approved the table design and asked for it in every table (coordinator session, 2026-12-28). This comment is the technical plan for that request. The label stays `status:plan-review`; the coordinator may set `status:ready`.

### Approach

Extend the existing `Table` in `packages/ui`; do not add a second one. Consumers already describe columns as data, so PR 1 gives the new look to every place that already renders `Table`, and the later PRs remove the hand-built copies. One issue, **seven PRs**: PRs 1-6 say `Part of #560`, PR 7 says `Closes #560`.

Look, from board `Table.dc.html`, in tokens only (never the board's hex values):

| Part        | Classes                                                                                                                    |
| ----------- | -------------------------------------------------------------------------------------------------------------------------- |
| Container   | `rounded-lg bg-surface shadow-card`, one box, no outline                                                                   |
| Header band | `bg-background text-sm font-semibold text-muted`, `border-b border-line`                                                   |
| Row         | `border-b border-line`, last row none; hover = `bg-primary-soft` at low opacity; **no lift**; selected = `bg-primary-soft` |
| Density     | comfortable `h-16`, avatar `size-10`; compact `h-12`, avatar `size-8`, sub-line hidden. Controls stay 44 px in both        |
| Sort        | header button in `text-primary` with an arrow                                                                              |
| Bulk bar    | sticky at the bottom, `bg-text text-surface`, `z-sticky`, `animate-rise`                                                   |
| Footer      | "Showing 1-20 of 24" and page buttons                                                                                      |

The board draws Arabic-Indic digits; NFR-06 wins, so digits are Western.

### Inventory (grep on `apps/web/src` and `packages/ui/src`)

**A. Already render the shared `Table` (9 call sites)**

| File                                                                                     | Today                                                                   | PR  |
| ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | --- |
| `clients/components/ClientsTable.tsx`                                                    | `Table` + own card list                                                 | 2   |
| `stock/components/StockTable.tsx`                                                        | `Table` + own card list                                                 | 2   |
| `orders/components/OrdersListView.tsx`                                                   | `Table`, no cards                                                       | 3   |
| `orders/components/ClientOrderPanels.tsx` (`ClientPaymentsTable`)                        | `Table`, no cards                                                       | 3   |
| `payments/components/ResponsiveTable.tsx` (used by `MovementsTable`, `OutstandingTable`) | generic `Table` + cards; **deleted**, its idea moves into `packages/ui` | 3   |
| `admin-users/components/AdminUsersTable.tsx`                                             | `Table`, no cards                                                       | 4   |
| `admin-fabrics/components/FabricsTable.tsx`, `RulesTable.tsx`                            | `Table`, no cards                                                       | 4   |
| `packages/ui/src/tabs-table.stories.tsx`                                                 | story                                                                   | 1   |

**B. Hand-built `<table>` (6, the ones ADR-519 item 6 left out)**

The issue text names stock, fabrics and rules among these six; they are in group A. The real six are:

| File                                                                           | What it needs from the component                                       | PR  |
| ------------------------------------------------------------------------------ | ---------------------------------------------------------------------- | --- |
| `admin-sizes/components/SizeGrid.tsx`                                          | row headers, group rows, input cells, centred columns                  | 5   |
| `size-charts/components/SizeChartTable.tsx`                                    | row headers, sticky first column, highlighted base column, input cells | 5   |
| `size-charts/components/AutoGradeDialog.tsx`                                   | row headers, input cells, plain look inside a dialog                   | 5   |
| `pattern-viewer/components/PiecePanel.tsx` (`EdgeTable`)                       | plain look, visible caption, row test ids                              | 6   |
| `reports/components/SheetTable.tsx` (used by `StatementTables`, `IncomeSheet`) | print look; stays as a thin title wrapper                              | 6   |
| `workshop-home/components/MonthlyCollectedChart.tsx` (`ChartTable`)            | screen-reader-only look                                                | 6   |

**C. Lists that act as tables.** Rule: records of one kind with three or more comparable fields per row.

| File                                                             | Columns                                                           | PR  |
| ---------------------------------------------------------------- | ----------------------------------------------------------------- | --- |
| `workshop-home/components/LateRows.tsx`                          | client, piece, remaining, days late, reminder                     | 7   |
| `workshop-home/components/TodayAppointments.tsx`                 | time, client, piece, kind                                         | 7   |
| `orders/OrderPaymentHistory.tsx`                                 | date, method, amount, receiver, void; reason as a row note        | 7   |
| `orders/components/ClientOrderPanels.tsx` (`ClientRecentOrders`) | piece, due, stage                                                 | 7   |
| `orders/components/OrderStockCard.tsx`                           | item, quantity, date                                              | 7   |
| `pricing/components/SimilarPricesCard.tsx`                       | piece, month, margin, price                                       | 7   |
| `reports/components/PreviousReports.tsx`                         | report and client, number, sent                                   | 7   |
| `clients/components/ImportRowList.tsx`                           | selection, name, phone, status (first real user of row selection) | 7   |

**D. Stay out, with the reason (copied into the ADR)**

- Cards with a picture or several blocks: `DesignsList`/`DesignRow`, `DesignLibraryPanel`, `OrdersBoard`/`OrderCard` (kanban), `RequestCard`, `FabricCard`, `VersionRow` (heading, summary, warning strip and three controls), `MeasurementSetCard`, `PortfolioCard`, `PickDialog`, photo strips.
- Form editors, where each row is a set of fields: `CostLinesCard`/`CostLineRow`, `FitRows`.
- Label and value pairs (`dl`): `SpecRows`, `OrderAccountCard`, `ClientAccountCard`, `OrderPieceCard`, `VersionInputs`, `KeyMeasurementsCard`, stat tiles.
- Steps, checks, timelines, legends, messages: `StepList`, `PrintSheet`, `ValidationReport`, `ApprovalTimeline`, `ChangeSummaryList`, `CompareLegend`, `DifferenceList`, `GridLegend`, `ImportPreview`, `CellProblems`, `CalibrationView`, `FitMarks`, `AvoidList`.
- Pickers and navigation: `CutPieceList`, `PieceList`, projector `PieceSwitcher`, `SizeChartList`. The projector has no table.
- Fewer than three fields: `ClientDesignsSection` (title and date, the whole row is the link).

### Component API (`packages/ui`)

```ts
interface TableColumn<Row> {
  id: string;
  header: ReactNode;
  cell: (row: Row) => ReactNode;
  numeric?: boolean; // kept: end-aligned
  align?: "start" | "center" | "end"; // wins over numeric
  rowHeader?: boolean; // <th scope="row">
  sticky?: boolean; // first column of a wide grid
  highlight?: boolean; // base size column
  sortValue?: (row: Row) => string | number | null; // makes it sortable
  card?: "title" | "badge" | "meta" | "note" | "actions" | "hidden"; // default "meta"
}
interface TableProps<Row> {
  columns;
  getRowKey;
  caption;
  className; // as today
  rows?: readonly Row[]; // exactly one of rows / groups (union type)
  groups?: readonly { id: string; header: ReactNode; rows: readonly Row[] }[];
  look?: "card" | "plain" | "print" | "hidden"; // default "card"
  captionVisible?: boolean;
  narrow?: "cards" | "scroll"; // default "scroll"
  density?: "comfortable" | "compact";
  sort?: { columnId: string; direction: "asc" | "desc"; onChange };
  selection?: { selected: ReadonlySet<string>; onChange; isDisabled?; labels; actions?: ReactNode };
  footer?: ReactNode;
  rowProps?: (row: Row) => { "data-testid"?: string; "data-voided"?: true };
}
```

- **Row actions** are a column with `card: "actions"` holding the existing `ActionMenu`; no new API.
- **Loading and empty** stay with `DataState` and `Skeleton variant="table"`, as every screen does now. PR 1 only restyles that skeleton to the new box. The table has no loading prop, so there is one way to do it.
- **Sorting:** `useTableSort(columns, rows, locale)` sorts with `Intl.Collator`, stable, nulls last in both directions; a header cycles ascending, descending, original order. Only for screens that hold **all** their rows.
- **Narrow:** the table and the cards are both rendered and CSS shows one (as `ResponsiveTable` does now), switched by a **container query** (`@container`, `@xl`), so a table in a narrow side card also becomes cards.
- **Semantics:** real `table`; `th scope="col|row|rowgroup"`, one `tbody` per group; `aria-sort` on the sorted `th` only, with a real `button` inside. Checkboxes are named per row; the header checkbox has the mixed state; a polite live region announces the count. `aria-selected` is not used, because it is not valid in a plain table.
- `packages/ui` holds no text: labels arrive as props.

### Reuse

- **Extended:** `Table`/`TableColumn` (`packages/ui/src/table.tsx`), `Skeleton`, `tokens.css`.
- **Used as is:** `Checkbox`, `ActionMenu`, `Avatar`, `Badge`, `IconButton`, `SegmentedControl` (density switch), `Button`, `ChevronEndIcon`, `readJson`/`writeJson` (`shared/storage`), `useDirection`, `DataState`, `STAGE_STYLES`, `useMoney`, `BalancePill`.
- **Created, with what was checked:**
  - `packages/ui/src/table-types.ts`, `table-head.tsx`, `table-body.tsx`, `table-cards.tsx`, `table-selection.tsx`: parts of `Table`, split for size. `ResponsiveTable`'s `RowCard` is the start of `table-cards.tsx`.
  - `packages/ui/src/table-pagination.tsx`: no pager exists; "show more" is a plain `Button`. `SegmentedControl` is a choice of values, not navigation.
  - `packages/ui/src/use-table-sort.ts`: no sort hook exists (`size-order.ts` orders sizes only).
  - `apps/web/src/shared/data-table/`: `useTableDensity`, `DensitySwitch`, `useTableLabels`. Nothing translates table labels or stores a density today.
  - `eslint-rules/table-allowlist.mjs`: same shape as `button-allowlist.mjs`, separate because the exemptions differ.

### Delivery

**PR 1: the component (L).**
Change `table.tsx`, `tokens.css` (`@custom-variant table-compact` beside the existing state variants, because lint rejects `data-[...]` classes), `skeleton.tsx`, `index.ts`, `tabs-table.stories.tsx`, `e2e/interactions.spec.ts`. Create the `packages/ui` files above, `table.test.tsx`, `use-table-sort.test.ts`. Write the ADR, design-system section and test cases.
The current props keep working, so no screen file changes. Stories: Table, Selected, Compact, Groups, Plain, Empty footer. Baselines come from the manual `ui-snapshots` workflow on the PR branch before merge.

**PR 2: clients and stock (L).** Needs PR 1. Sets the pattern for the rest.
`shared/data-table/*`, `ClientsTable.tsx`, `ClientCells.tsx`, `ClientsList.tsx`, `ClientsScreen.tsx`, `ClientsToolbar.tsx`, `StockTable.tsx`, `StockScreen.tsx`, `StockToolbar.tsx`, `messages/{ar,en}.json`. New hook `clients/hooks/use-clients-page.ts`: `useClients` is infinite and six other places use it, so it stays. Deletes `ClientCard` and `StockCard`.

**PR 3: orders list and payments (M).** Needs PR 2.
`OrdersListView.tsx`, `ClientOrderPanels.tsx` (`ClientPaymentsTable`), `MovementsTable.tsx`, `OutstandingTable.tsx`, `PaymentsScreen.tsx`, `use-payments.ts` (offset instead of a growing limit), its query key. Deletes `ResponsiveTable.tsx`.

**PR 4: admin lists (M).** Needs PR 2.
`AdminUsersTable.tsx`, `use-admin-user-columns.tsx`, `use-admin-users.ts`, `AdminUsersScreen.tsx`, `FabricsTable.tsx`, `RulesTable.tsx`.

**PR 5: measurement grids (M).** Needs PR 1.
`SizeGrid.tsx`, `SizeChartTable.tsx`, `AutoGradeDialog.tsx`. All `narrow="scroll"`: a grid of sizes has no useful card form, and two copies of an input would duplicate its label.

**PR 6: last three tables and the guard (M).** Needs PRs 2-5 and #547.
`PiecePanel.tsx`, `SheetTable.tsx`, `MonthlyCollectedChart.tsx`; then `eslint-rules/frontend.mjs` (`tableRules`: `JSXOpeningElement[name.name='table']`), `eslint-rules/table-allowlist.mjs` (**expected to be empty**), `eslint.config.mjs`, `scripts/table-guard.test.mjs`.

**PR 7: table-like lists (L).** Needs PR 2. The eight files of group C, `look="plain"` inside their `Card`. If it passes about 600 changed lines, split into home and orders, then the rest.

PRs 3, 4 and 5 can run in parallel; they share only `messages/*.json`.

### What each list screen gets

| Screen         | Sort                                   | Paging          | Density switch |
| -------------- | -------------------------------------- | --------------- | -------------- |
| Clients        | none (see below)                       | numbered, 20    | yes            |
| Stock          | item, remaining, cost                  | all rows        | yes            |
| Orders list    | number, client, due, remaining         | all loaded rows | yes            |
| Movements      | none                                   | numbered        | yes            |
| Outstanding    | client, remaining, days late           | all rows        | yes            |
| Admin users    | none                                   | numbered, 20    | yes            |
| Fabrics, rules | fabric name; rules keep priority order | all rows        | yes            |

Stock quantities have different units, so "remaining" sorts within a unit, grouped by unit.

### Decisions (the build writes `docs/decisions/560-shared-table.md`)

1. Extend `Table`; ADR-519 item 6 is superseded.
2. No sort on a list the server pages: sorting 20 of 24 clients would give a wrong answer. The board shows a sort on the clients' "remaining"; that needs an API parameter, so it goes to a follow-up.
3. The bulk bar and row checkboxes ship in the component and are used in the import dialog. They are **not** switched on for clients yet: the board's three bulk buttons (WhatsApp, export, hide) have no action behind them today, and the issue excludes new behaviour.
4. For the same reason the clients list gets no "⋯" menu in this issue.
5. Clients follow the board: phone and area become the sub-line under the name instead of a phone column. No data is removed; compact density hides the sub-line, by choice of the user.
6. Phone cards show every field the table shows, so nothing is hidden behind a tap. Title and badge on top, the rest as label and value.
7. Density is one preference per device (`localStorage`, key `tafsila.table-density`), shared by all tables.
8. The row itself is not clickable; the link in the title cell is. Checkbox and menu sit in the same row, and a clickable row has no keyboard equivalent.

**Follow-up issue to open with PR 2:** clients list sort by remaining (API), row menu, and bulk WhatsApp, export and hide.

**Data, schema, migration, API contract:** no change.

### Tests

The repo has no DOM test library: unit tests read static markup, and keyboard behaviour is tested in Playwright.

**Unit** (`table.test.tsx`, `use-table-sort.test.ts`)

- 3 columns, 2 rows: `scope="col"` three times; `rowHeader` gives `<th scope="row">`.
- Sort on `amount` descending: `aria-sort="descending"` on that header only.
- Sort `[120, null, 1800, 250]`: ascending `120, 250, 1800, null`; descending `1800, 250, 120, null`. Equal values keep their order. Arabic names `["سلمى","أمل","هدى"]` give `أمل, سلمى, هدى`.
- Selection 1 of 3 = mixed header; 3 of 3 = checked; a disabled row is left out of "select all".
- Groups of 2 and 3 rows: two `tbody`, each with a `scope="rowgroup"` header spanning all columns.
- `narrow="scroll"` renders no list; `narrow="cards"` renders one item per row with every non-hidden column.
- Pagination: 24 rows, 20 per page, page 2 = "21-24 of 24", next disabled; 0 rows and 1 page render no pager.
- `look="hidden"` has `sr-only`; `look="print"` has no shadow and no scroll box.
- Density: an unknown stored value falls back to comfortable.
- Existing component tests of each migrated screen are updated in the same PR.

**Playwright, `packages/ui/e2e/interactions.spec.ts`:** Tab to a sort header, Enter sorts, Space sorts back; Space on a checkbox shows the bulk bar and updates the live region; the row menu opens with Enter and Escape returns focus; at a 375 px container cards show, the table is hidden and nothing scrolls sideways; reduced motion turns the bar animation off. In RTL and LTR.

**App e2e:** `clients-list`, `stock`, `orders-details`, `payments`, `admin`, `admin-fabrics`, `size-charts`, `pattern-viewer-panel`, `reports`, `reports-print`, `workshop-home`, `clients-import`, `order-stock-picker`, `pricing` keep passing in `ar` and `en`. Add: clients page 2 and back; density kept after reload; clients and stock at 390 px. `payments.spec.ts` lines 77-82 read the history as a list and need a new locator in PR 7. `reports-print.spec.ts` must still count 60 `tbody tr`.

**Guard:** `<table>` in a feature file fails; `<Table>` passes; a button-allow-listed file still fails on `<table>`; a table-allow-listed file still fails on `<button className>`.

**Manual cases** (`docs/test-cases/ui/560-shared-table.md`): TC-UI-560-01 clients list, Arabic · 02 English · 03 phone cards · 04 compact density kept after reload · 05 page 2, then a search returns to page 1 · 06 sort stock and orders · 07 stock actions menu · 08 movements and balances · 09 admin users, fabrics, rules · 10 edit a cell in both size grids with Tab · 11 printed statement of 60 orders repeats its header · 12 import: select all skips greyed rows · 13 screen reader reads headers, sort and selection · 14 keyboard only · 15 reduced motion · 16 order payment history with a voided payment.

### Docs

`docs/frontend/design-system.md` ("Tabular data" row, new "Table" section, guard section), `docs/CONTEXT_MAP.md`, `docs/decisions/560-shared-table.md` and a "superseded" line in ADR-519, SRS FR-WS-02 and FR-WS-05 (presentation only), test cases, `docs/handbook/learning-log/560-shared-table.md`, `docs/plans/560-shared-table.md` (copy of this comment, PR 1). OpenAPI, Postman and seed: no change. Screenshots, desktop and phone, `ar` and `en`, in every PR.

### Risks

| Risk                                                                                                                                    | Handling                                                                                                               |
| --------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Flat ESLint config: a later `no-restricted-syntax` **replaces** the earlier one, so adding an allow-list can switch off the other guard | Each override lists every rule group except its own; the cross cases above test it                                     |
| Guard tests that write temp files already collide (#547)                                                                                | PR 6 waits for #547; `table-guard.test.mjs` lints text against an existing path and writes nothing                     |
| A `@container` element inside `flex items-center` collapses to zero width (`ClientsList`, `AdminUsersTable`)                            | The root always has `w-full`; checked at 390 px                                                                        |
| Two copies of each row duplicate ids and test ids                                                                                       | No ids inside `cards` cells; `rowProps` goes to the table copy only; e2e uses role locators, which skip hidden content |
| Inputs lose focus while typing if cells remount                                                                                         | Cells are called as functions, never used as component types; row and column keys are stable; TC-10                    |
| Print header no longer repeats                                                                                                          | `look="print"` keeps `thead` and has no overflow box; `report-print.css` stays                                         |
| Selection or page left over after a filter change                                                                                       | Page returns to 1 and selection clears when search or filter changes                                                   |
| Page beyond the end after a delete                                                                                                      | The page is clamped to the last page                                                                                   |
| Function props from a Server Component                                                                                                  | `use-client.test.ts` guards it; the sort and selection parts carry `"use client"`                                      |

### Size, model, session

XL stays (seven PRs). `build:sonnet` stays: patterns exist and the API is fixed here. `needs-interactive` answers `no`; note that snapshot baselines need someone to start the `ui-snapshots` workflow for PR 1. No `needs:decision`.

---

_Generated by [Claude Code](https://claude.ai/code)_

## Deviations

- PR 1: `TableSort` is `{ columnId, direction, onChange }` where `onChange` receives the next `{ columnId, direction }` (a null `columnId` means the original order); `useTableSort` returns exactly this object, so a screen passes it through.
- PR 1: pagination is a separate exported `TablePagination` (with `pageRange`) that the screen passes in `footer`; `Table` itself has no paging prop, which keeps one way to do it.
- PR 1: `Checkbox` now draws a dash for the mixed state (it showed a white check on white); `Skeleton variant="table"` became one white box with avatar rows.
- PR 1: the old `TableStory` is replaced by the stories in `table.stories.tsx` (Default, Selected, Compact, Cards, Groups, Plain, With pagination); its four baselines are deleted and the new ones come from the `ui-snapshots` workflow.
- PR 2: the pager and density texts live in a new top-level `dataTable` message namespace used by every list; `shared/data-table` holds only what is used now (`useTableDensity`, `DensitySwitch`, `usePaginationLabels`); the selection labels arrive with the import dialog (PR 7), so nothing is unused in the meantime.
- PR 2: `useTableDensity` reads `localStorage` through `useSyncExternalStore` (server value is comfortable), so every table and switch on the page follow one change without a context.
- PR 2: stock "remaining" sorts by unit first (cloth, then pieces) and by quantity inside a unit (`remainingSortValue`).
- PR 2: `BalancePill` lost its `format` prop and the clients `loadMore` and `phone` messages were deleted (no caller after the cards moved into `Table`).
- PR 3: `ResponsiveTable` is deleted; the movements list pages by number from the server (`usePaymentList(range, q)` holds its own page, offset instead of a growing limit, key carries the page) and has no sort; the outstanding and orders lists hold every row and sort.
- PR 3: the orders list title cell is the piece with the link to the order; the number becomes plain text (one link per row); the payments "show more" message was deleted.
- PR 4: the admin users list pages by number (`useAdminUsers` holds its own page, offset in the query key, no sort); fabrics sort by name; rules keep their priority order and have no sort; the "show more" messages of the users list were deleted.
- PR 5: the three measurement grids (admin size grid, size chart, auto-grade dialog) use `Table` with `narrow="scroll"`; the sticky column gets `z-10`; the auto-grade dialog uses `look="plain"`.
- PR 6: `PiecePanel` uses `look="plain"` with `density="compact"` and a visible caption; `SheetTable` stays a thin wrapper (`look="print"`, its `title` is now a string because it is also the caption); the chart table is `look="hidden"`. `eslint-rules/table-allowlist.mjs` is empty; the button allow-list override keeps the table rule on.
- PR 7: the eight table-like lists use `look="plain"` and `narrow="cards"` (no density switch: they sit in side cards); their column headers and captions are new `columns`/`caption` messages next to each list; the import dialog keeps its own "N selected" footer and gets the table's bulk bar; the import flow exposes `select(next)` instead of `toggle(index, on)`; the unused `clients.profile.recentOrders.due` message is deleted; the order payment history shows the void reason inside the action cell, not as a separate row note.

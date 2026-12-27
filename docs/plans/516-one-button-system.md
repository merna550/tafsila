# Plan #516 (copy of the plan comment)

## Plan (#516)

**Split.** L is too big for one PR (about 30 files plus snapshots). This issue (now size M) does the shared components, the link-style button recipes and the Select. Part 2 is **#519** (chips, row action menu, tables, lint guard; Depends on #515 and #516). Scope bullets for chips, row actions, tables and the lint rule move to #519.

### Reuse inventory

- `packages/ui/src/button.tsx` (`BUTTON_VARIANT_CLASSES`, `Button`): extended, not copied. `ButtonLink` reuses the same classes and base string; the base string is extracted to one exported `BUTTON_BASE_CLASSES` so button and link cannot drift. Three apps/web files (`NewPatternLink`, `DesignsHeading`, `ClientReportLink`) import `BUTTON_VARIANT_CLASSES` today and rebuild the base by hand: they go away.
- `packages/ui/src/link.tsx` (`Link`, `asChild` via Slot): same `asChild` pattern reused for `ButtonLink`. `Link` does not fit as it is underlined text.
- `packages/ui/src/segmented-control.tsx`: its inner toggle is the same look as `Chip`. Checked: it is a grouped control with a shared track, `Chip` is a standalone pill; `Chip` is created, and the segment button stays (no reuse possible without bending it). `Chip` itself is used in #519.
- `packages/ui/src/select.tsx` (Radix): reused for `MeasurePointList`. Gap: it has no optgroups. Decision: flatten to one list, option label is "piece name, point" (already built from `t(p.kind, {piece, index})`, so the piece name is in the label); no change to `Select`.
- No existing dropdown-menu component: that is #519.

### Approach

1. **Variants: four kinds.** `primary`, `secondary`, `text` (rename of `ghost`), `danger`. `dangerOutline` is removed: its three users (`DeleteAccountCard`, `AdminFabricEditScreen`, `SizeChartPanel`) become `secondary` triggers that open the existing confirm dialog, whose confirming button is `danger`. Codemod `variant="ghost"` to `"text"` (about 13 files + tests). Docs rule stays: danger only on the confirming button.
2. **`ButtonLink`** (`packages/ui/src/button-link.tsx`): props `variant` (no `danger`), `asChild`, anchor props, same sizes as `Button`; renders `<a>` or the child (next-intl `Link`). Exported from `index.ts`.
3. **`Chip`** (`packages/ui/src/chip.tsx`): `selected` boolean maps to `aria-pressed`, one style (selected = `bg-primary-soft text-primary`, unselected = surface + `border-line`), `min-h-11`, FOCUS_RING. Added to the design system here, used in #519.
4. **Replace recipes** with `Button`/`ButtonLink`: `NewPatternLink`, `PatternLink`, `CompareBar`, `VersionHistoryHeader`, `VersionRow`, `MeasurementSetsSection`, `MeasurementSetCard`, `SaveBar`, `FabricFormView`, `AdminFabricsScreen`, `ContinueBar`, `DesignsHeading`, `ClientReportLink`, both `not-found.tsx` (the `(workshop)` one checked, it has no recipe). The `min-h-12 text-lg` big variant (MeasurementSetsSection, SaveBar, not-found) is dropped to the standard size: one size set, no `size` prop.
5. **`MeasurePointList`**: native `<select>` to `Select` (`aria-label` from the existing `label`, `dir` from locale, empty value shown as placeholder `t("choose")`; `testId` moves to the trigger).

### Files

Create: `packages/ui/src/button-link.tsx`, `chip.tsx`, `button-link.test.tsx`, `chip.test.tsx`, stories for both.
Change: `packages/ui/src/button.tsx`, `index.ts`, `button.test.tsx`, `button.stories.tsx`, the 15 files above, `MeasurePointList.tsx`, the `ghost`/`dangerOutline` users, `docs/frontend/design-system.md` (4 kinds, `ButtonLink`, `Chip`, size rule).

### Data / API

None.

### Test plan

- Unit (ui): `ButtonLink` renders an `<a>` with the variant classes; `asChild` styles a child link; `Chip` `selected` toggles `aria-pressed`; `Button` has no `ghost`/`dangerOutline` (type test via `// @ts-expect-error`).
- Unit (web): each touched component keeps its role and name (`getByRole("link", {name})`); `MeasurePointList` choosing two points through the `Select` still emits the same measurement as before (existing test adapted to Radix, `userEvent` open + click).
- E2E: existing flows for versions compare, measurement save, admin fabric create, not-found page unchanged; add one assertion that no `<a>` or `<button>` outside `packages/ui` carries `bg-primary` hand-written (grep test lives in #519).
- Visual: snapshots of the touched screens renewed in this PR (ar desktop and phone); review that primary count per screen is 1.
- Manual: TC-UI-516-01 versions page, TC-UI-516-02 measurements save bar, TC-UI-516-03 measure-point selects (keyboard + Arabic), TC-UI-516-04 admin fabrics, TC-UI-516-05 404 page in ar/en.

### Docs

`docs/frontend/design-system.md`, `docs/test-cases/ui/` (new file for 516), decision file `docs/decisions/516-one-button-system.md` (four kinds, `dangerOutline` removed, no `size` prop, flattened measure-point select). No SRS, OpenAPI or seed change.

### Risks

- Wide codemod: handled by TypeScript (removed variants fail the build) and one commit per step.
- Radix Select in jsdom tests needs pointer-capture stubs: reuse the stubs the existing `Select` tests use.
- Visual drift in snapshots: limited to the listed screens; reviewed in the PR screenshots.
- Depends on #515 (soft secondary look): build after it merges so snapshots are renewed once.

### Size / labels

Size L reduced to **M** (relabelled); `build:sonnet` and `plan:sonnet` fit. `needs-interactive.mjs` on the files: `no`. No `needs:decision`. Status label left for Merna.

---

_Generated by [Claude Code](https://claude.ai/code)_

## Deviations

- Measure-point select: `Select` has no `data-testid`, and `select.tsx` is owned by #517 in parallel, so the test id sits on a wrapper div and the e2e opens the combobox through its role.
- `NewPatternLink`, `PatternLink` and the other recipes use `ButtonLink asChild` around the router `Link`.
- Stacked on #522: PR base is `feat/515-soft-surfaces` with the `stacked` label; the snapshot workflow (#524) renews the stale story baselines.

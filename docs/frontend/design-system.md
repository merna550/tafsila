# Using the design system

How to build a screen from `packages/ui` so every page looks and behaves the same. This is the **how-to**; the brand itself (palette, type, voice, principles) is in [the design system](../design-system/README.md), its values in [`tokens.json`](../design-system/tokens.json), and the generated Tailwind theme in [`packages/ui/src/tokens.css`](../../packages/ui/src/tokens.css) (ADR-80: change the brand in `tokens.json`, run `pnpm tokens`, never edit the generated block). Component decisions: ADR-031 and ADR-033; error placement: ADR-030 and ADR-72 (see [the list](README.md#decisions)).

Screenshots below are the committed Storybook snapshots in `packages/ui/e2e/__snapshots__` (brand applied, ADR-80). They are copies for reading; the originals are regenerated only by the snapshot job.

## Tokens: what you may write

Style only with the classes the tokens generate. Raw colours, `bg-[...]` and Tailwind palette colours fail ESLint.

| Need              | Use                                                                                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Page background   | `bg-background` (warm fabric)                                                                                                                                |
| Card, field, menu | `bg-surface` + `shadow-card`; grouped areas `bg-surface-hover`                                                                                               |
| Text              | `text-text` for reading, `text-muted` for hints and metadata                                                                                                 |
| Actions, links    | `text-primary`, `bg-primary text-on-primary`, selected rows `bg-primary-soft`, focus `ring-focus`                                                            |
| Highlight         | `bg-accent text-on-accent`, `bg-accent-soft` (sparingly); `saffron` is decoration, never text                                                                |
| States            | `text-success`, `text-warning`, `text-danger`, always with an icon or words                                                                                  |
| Lines             | `border-line` (dividers, containers that need an edge), `border-border` (control borders only: inputs, checkboxes, switches)                                 |
| Type              | `text-xs` 13 · `text-sm` 15 · `text-base` 17 · `text-lg` 20 · `text-xl` 24 · `text-2xl` 32                                                                   |
| Shape             | `rounded-sm` badges · `rounded-md` buttons and inputs · `rounded-lg` cards and dialogs                                                                       |
| Elevation         | `shadow-card` (cards, tables, top bar), `shadow-card-hover` (interactive card on hover), `shadow-popover` (select lists), `shadow-overlay` (dialogs, sheets) |
| Soft status fills | `bg-success-soft`, `bg-warning-soft`, `bg-danger-soft` behind the matching text colour (badges, quiet danger button)                                         |
| Layers            | `z-sticky` < `z-overlay` < `z-modal` < `z-popover` < `z-toast` (selects and tooltips use `z-popover`, so they open above dialogs)                            |

## Themes

There is one theme, indigo on warm fabric, for every page ([ADR-592](../decisions/592-theme-default.md)). You write classes (`bg-primary`, `text-muted`) and never a colour. Headings `h1` to `h4` are Alexandria by themselves; add `font-heading` to the app name or a key number. Order stage and payment state colours are `order-*` / `late-*` tokens.

Only the sizes in the table above exist: `rounded-xl` or `text-3xl` compile to nothing.

The pattern editor sets `data-editor-theme="dark"` or `"light"` on its frame. The same classes work there; the lines of a drawing use the `draw-*` tokens (`stroke-draw-cut`, `bg-draw-canvas`), which exist only for the editor.

The workshop frame is `AppShell variant="sidebar"` wrapped by `WorkshopShell` (`features/workshop-shell`); a new workshop section is one entry in `nav.ts` and one path in `WORKSHOP_PATHS`, with its pages under `app/[locale]/(workshop)/`.

## Which component for what

| Need                                     | Component                                           | Notes                                                                                                                                                  |
| ---------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| An action                                | `Button` (`primary`, `secondary`, `text`, `danger`) | `min-h-11` (44px) already built in; one size, no `size` prop                                                                                           |
| A link that looks like a button          | `ButtonLink` (`primary`, `secondary`, `text`)       | `asChild` around the router `Link`; never copy the button classes by hand                                                                              |
| A filter or kind toggle                  | `Chip` (`selected` = `aria-pressed`)                | standalone pill; a grouped control is `SegmentedControl`                                                                                               |
| A row's secondary actions                | `ActionMenu` (Radix dropdown menu)                  | one `Button` `text` for the main action, the rest in the menu; each entry keeps its full accessible name (`ariaLabel`); destructive = `tone: "danger"` |
| A menu of a menu bar                     | `MenuButton`                                        | a text button that opens a list; an entry can show a shortcut, a check mark or a line above it; used by the pattern editor                             |
| Photo tile controls                      | `PhotoRemoveButton`, `AddTile`                      | the round "x" on a photo and the dashed "add" tile; a caller sets only the size                                                                        |
| An icon-only action                      | `IconButton`                                        | needs an accessible label from messages                                                                                                                |
| Navigation                               | `Link`                                              | never a `Button` that calls `router.push`                                                                                                              |
| Text, long text, choices                 | `Input`, `Textarea`, `Select`                       | always inside a `FormField`                                                                                                                            |
| Text that can also be picked from a list | `Combobox` (`options`, optional last `action` row)  | free text stays allowed; Enter on an open list picks and never submits; Escape closes the list first; the list is inline so it works inside a `Sheet`  |
| Yes/no, one of many, many of many        | `Switch`, `Radio`, `Checkbox`                       | switch for a setting that applies at once, checkbox for a form value                                                                                   |
| A grouped block of content               | `Card`                                              | optional `title` and `footer`                                                                                                                          |
| Status or count                          | `Badge`                                             | state is never colour alone                                                                                                                            |
| Tabular data                             | `Table`; sections of a page: `Tabs`                 | the one table for the whole app, see [Table](#table-560); no hand-written `<table>` in a feature                                                       |
| A key number with its label              | `StatTile` (inside a `dl`)                          | admin overview; no story yet (baselines need Docker)                                                                                                   |
| A filter of exclusive choices            | `SegmentedControl`                                  | toggle buttons with `aria-pressed`, not tabs (no panels)                                                                                               |
| A picture card to pick one or several    | `OptionCardGroup` (`options` array, `multiple`)     | radio pattern for one, checkbox pattern for several; drawing slot; disabled reason shown on the card                                                   |
| A person                                 | `Avatar`                                            |                                                                                                                                                        |
| Blocking question or short form          | `Dialog`                                            | centred, traps focus, closes on Escape                                                                                                                 |
| Side or bottom panel (filters, menu)     | `Sheet` (`start`, `end`, `bottom`)                  | on phones prefer `bottom`                                                                                                                              |
| Extra explanation on hover or focus      | `Tooltip`                                           | never the only place an instruction lives                                                                                                              |
| Result of an action                      | `useToast().showToast`                              | tones `success`, `info`, `warning`, `danger`                                                                                                           |
| Loading, empty, load failed              | `Skeleton`, `EmptyState`, `ErrorState`, `Spinner`   | all three on every data screen; wire with `DataState` (ADR-72)                                                                                         |
| Page frame and page title                | `AppShell`, `PageHeader`                            | `AppShell` has the banner slot used by the connection banner                                                                                           |

Components take already-translated strings as props; none holds literal text. If you repeat JSX twice, promote it to `packages/ui` with a test and a story rather than restyling in the feature.

## Soft surfaces (issue #515)

Cards and tables have a light `border-line` hairline plus a faint `shadow-card` (ADR-592). Dividers inside use `border-line`. `Card interactive` lifts 3px-ish (`-translate-y-0.5`) with `shadow-card-hover`, and not with reduced motion. Inputs keep a 1px `border-border` (3:1) and a soft focus halo (`ring-focus/20`). A `Select` with no options shows `emptyLabel` and an optional `emptyAction` slot in the open list.

## Entrance, count-up and skeletons (issue #521)

`Reveal` (`packages/ui`) fades a block in with a 10 px rise; `index` staggers siblings by 60 ms, capped at 8 (use `revealStyle(index)` with `animate-rise` on a tag it cannot wrap, such as an `li`). `StatTile countUp={n} format={fn}` counts from 0 in 600 ms once on mount; the final text is always in an `sr-only` span and the counting span is `aria-hidden`; reduced motion shows the final value at once. Stage bars use `origin-start animate-grow` (grows from the right in Arabic). `DataState skeleton="table|cards|board|profile"` picks a loading shape that matches the screen: `board` for orders, `cards` for home and designs, `profile` for a client, `table` (default) for lists. The shimmer moves a background, the one named exception to "opacity and transform only", and stops under reduced motion.

## Motion (issue #517)

Three durations (`--duration-fast` 120 ms, `-base` 200 ms, `-slow` 320 ms) and one curve (`--ease-standard`, `cubic-bezier(.2,.8,.2,1)`); only `opacity` and `transform` move. Dialog, Sheet, Select, Tooltip and Toast use the `animate-*` utilities from `tokens.css` on `data-[state=open|closed]`; Sheets slide along `--dir-sign`, so start and end mirror in RTL. One global `prefers-reduced-motion: reduce` block turns all animation and transition off. Never write a duration or easing by hand; no motion library (ADR-517).

### Press, lift and sliding indicator (issue #520)

`press` (scale .97 while held) and `lift` (up 3px plus `shadow-card-hover`, only on devices that hover and never with reduced motion) are utilities in `tokens.css`; use the `PRESS_CLASSES` and `LIFT_CLASSES` constants from `styles.ts` in `packages/ui`, or the class names directly in the web app. `Card interactive`, enabled option cards, tab triggers, segmented buttons, order cards, start cards and sidebar items already use them. `Tabs` and `SegmentedControl` slide one `aria-hidden` indicator measured by `useSlidingIndicator` (transform only, `inset-inline-start` based so RTL works, no transition on the first paint).

## Primary and secondary actions

One filled `primary` button per screen, in `PageHeader actions` or at the end of the form. Everything else is `secondary` (a tonal `primary-soft` fill, no outline) or a `text` button / `Link`. A delete trigger on a page is `secondary` and opens a confirm dialog; `danger` is used only on the confirming button of a destructive `Dialog` (there is no `dangerOutline`), never as the page's primary action.

![Button variants in RTL](images/button-variants-rtl.png)
![Button variants in LTR](images/button-variants-ltr.png)

## Forms

- One column, labels above controls, `gap-4` between fields, actions at the end of the form (the end side flips by itself in RTL).
- Every control sits in a `FormField`, which links label, hint and error with the right ids and ARIA attributes. Spread the render-prop `control` on the input.
- Field validation errors (`fieldErrors` from the `ApiError`) go under the field; a failed submit shows a toast; never both for the same message (ADR-030).
- Hints say what to enter ("in cm"); errors say what happened and what to do, in plain Arabic.

```tsx
<FormField label={t("client.name")} error={errors.name}>
  {(control) => <Input {...control} {...register("name")} />}
</FormField>
```

![FormField with an error in RTL](images/form-field-error-rtl.png)

## Page structure and spacing

```
AppShell
  PageHeader (title, description, one primary action)
  content: Cards on bg-background, gap-6 between sections
    Card
      data: DataState -> Skeleton | EmptyState | ErrorState | content
```

Rhythm: `gap-2` inside a control group, `gap-4` between fields, `gap-6` between cards and sections, `p-4` on phones and `p-6` from `md` up. Controls are at least 44px tall with at least `gap-2` between them. Pages are Server Components that compose a feature; `"use client"` stays on interactive leaves.

![Card and badges in RTL](images/card-badges-rtl.png)

## Loading, empty and error

Every data screen shows all three states from shared components:

| State       | Component                                                                    | Text                                                    |
| ----------- | ---------------------------------------------------------------------------- | ------------------------------------------------------- |
| Loading     | `Skeleton` (`line`, `block`, `circle`, `table`, `cards`, `board`, `profile`) | none; `Spinner` with a label only for short waits       |
| Empty       | `EmptyState` with a next action (a `Button`)                                 | says what to do, not "no data"                          |
| Failed load | `ErrorState` with `onRetry` and `retryLabel`                                 | plain Arabic and the copyable reference, never a status |

![Loading in RTL](images/loading-rtl.png)
![EmptyState in RTL](images/empty-state-rtl.png)
![ErrorState with retry in RTL](images/error-state-rtl.png)

A failed action (save, delete) is a toast, not an `ErrorState`:

![Toasts in RTL](images/toasts-rtl.png)

The full placement table (field, toast, ErrorState, redirect on 401, 403 message, offline banner) is in [README: Error display](README.md#error-display) and the message catalogue in [docs/errors.md](../errors.md).

## Visual snapshots

Every story gets four snapshots (RTL/LTR, desktop/mobile) in `packages/ui/e2e/__snapshots__`. They must come from Linux with the same browser as CI: a Mac or Windows machine renders fonts differently and the `storybook` CI job then fails.

Regenerate them on any machine with Docker (Docker Desktop on a Mac):

```bash
pnpm --filter @tafsila/ui test:visual:update:docker
```

- Add `--check` (`pnpm --filter @tafsila/ui test:visual:update:docker -- --check`) to only compare, `--dry-run` to print the `docker run` command without running it.
- The script `scripts/ui-snapshots-docker.mjs` reads the Playwright version of `packages/ui` from `pnpm-lock.yaml` and runs the official image `mcr.microsoft.com/playwright:v<version>-noble` (Ubuntu 24.04, like CI's `ubuntu-latest`), so the browser build follows the lockfile.
- The repo is mounted read-only and copied inside the container (your `node_modules` is untouched); only `packages/ui/e2e/__snapshots__/` is written back.
- Without Docker it stops with a clear message. Then review the changed images (`git diff --stat`) and commit them.

### Without Docker: the `ui-snapshots` workflow (#523)

1. Push your branch. 2. GitHub, Actions tab, `ui-snapshots`, Run workflow, type the branch name (never `main` or the default branch; only letters, digits, `.`, `_`, `/`, `-`). 3. A read-only job renews the snapshots on Linux and uploads them; a second job (write token, runs no branch code) copies only the `.png` files into `packages/ui/e2e/__snapshots__/`, fails if anything else or a non-regular file mode is staged, and commits to that branch; the job summary lists changed and new PNGs. 4. Pull the branch and review the images. Every picture is renewed, also those inside the tolerance: the comparison does not see a small colour change (teal against indigo passed, #592).

Known limit: a push made with `GITHUB_TOKEN` does not start the PR checks. Push any real follow-up commit afterwards to re-run CI.

## Table (#560)

`Table` in `packages/ui` is the only table. Describe columns as data (`columns`, `rows` or `groups`, `getRowKey`, `caption`); the look is fixed: one white rounded box with a soft shadow, a light header band, hairline rows, a soft hover tint (no lift), round avatars, colour chips for states and amounts.

| Need                        | How                                                                                                                                                                                                                      |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Row name for screen readers | `rowHeader: true` on a column (`th scope="row"`)                                                                                                                                                                         |
| Sort                        | `sortValue` on the column and `sort` from `useTableSort(columns, rows, locale)`; only for screens that hold all rows (never a server-paged list). A header cycles ascending, descending, original order; nulls sort last |
| Select rows                 | `selection` (set of keys, labels, optional bulk `actions`); the header checkbox is mixed when some are chosen; greyed rows are left out of "select all"                                                                  |
| Row actions                 | a column with `card: "actions"` holding an `ActionMenu`                                                                                                                                                                  |
| Pages                       | `footer={<TablePagination labels={usePaginationLabels()} ... />}`; `pageRange` clamps a page past the end; a server-paged list holds the page in its own hook (`useClientsPage`)                                         |
| Compact rows                | `density={useTableDensity()[0]}` from `@/shared/data-table` (one choice per device) and a `<DensitySwitch />` in the toolbar; hide a sub-line with `table-compact:@xl:hidden` (the phone card keeps it)                  |
| Narrow screens              | `narrow="cards"`: each row becomes a card (columns go to `card` slots: title, badge, meta, note, actions, hidden); the default `scroll` keeps a grid scrolling sideways                                                  |
| Grids and dialogs           | `look="plain"`, `look="print"`, `look="hidden"`, `groups`, `sticky`, `highlight`, `align`                                                                                                                                |
| Loading and empty           | `DataState` with `Skeleton variant="table"` and `EmptyState`; the table has no loading prop                                                                                                                              |

Rules: cells are called as functions, never mounted as component types (inputs would lose focus); a card carries no ids or test ids (use `rowProps` for the table copy); labels arrive as props. A hand-written `<table>` in `apps/web/src` fails lint; the allow-list `eslint-rules/table-allowlist.mjs` is empty ([ADR-560](../decisions/560-shared-table.md)). A list of records with three or more comparable fields per row (late payments, appointments, payment history, similar prices, previous reports, the import rows) is a `Table` with `look="plain"` and `narrow="cards"` inside its `Card`: the card form shows whenever that card is narrow, so a side column reads as cards even on a desktop.

## Icons

Outline, 1.5px stroke, 20 to 24px, drawn in `currentColor` so they follow `text-text`, `text-primary` or a state colour. The shared set lives in `packages/ui/src/icons.tsx` (`CheckIcon`, `ChevronDownIcon`, `CloseIcon`); add new ones there. Directional icons (arrows, chevrons, back) take `rtl:-scale-x-100`. An icon never carries meaning alone: pair it with text or an `aria-label` from messages.

## RTL rules

- Arabic (`ar`, RTL) is the default; check every screen in `ar` and `en` and at phone width. Storybook renders each story in both directions.
- Logical classes only: `ms-*`, `me-*`, `ps-*`, `pe-*`, `start-*`, `end-*`, `text-start`, `text-end`. `ml-*`, `mr-*`, `left-*`, `right-*`, `text-left` fail ESLint.
- Numbers are Western digits and always show their unit (سم). Keep numbers and Latin words inside Arabic text in their own span when the direction matters.
- Overlays pass the page `dir` (`ToastProvider dir`); `Sheet` is attached to `start` or `end`, never left or right.

## Adding a component

1. Build it from tokens in `packages/ui/src`, with a JSDoc purpose comment, typed props and no literal text.
2. Add a Vitest test next to it and a story (it gets the RTL/LTR, desktop/mobile snapshots).
3. Export it from `packages/ui/src/index.ts`, add its row to the table above.
4. If it needs a new colour or size, add it to `docs/design-system/tokens.json`, run `pnpm tokens`.

## One button guard (#519)

A hand-styled `<button className=...>` in `apps/web/src` fails `pnpm lint` (rule in `eslint-rules/frontend.mjs`). Use `Button`, `IconButton`, `Chip`, `ActionMenu`, `SegmentedControl` or the tile buttons. A raw `<button>` without `className` that only wraps a native control is fine.

When none of them can do the job (a whole row or card that is the button, a control on a dark surface), add the file to `eslint-rules/button-allowlist.mjs` with a one-line reason. The list is meant to stay short; prefer extending a shared component.

Row actions: one visible `text` button for the most used action, the others in an `ActionMenu` named "More actions for {name}". At most four button looks on a screen.

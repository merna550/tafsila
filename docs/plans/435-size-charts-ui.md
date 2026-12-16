## Plan — #435 Size charts screens

**Approach.** New feature `apps/web/src/features/size-charts/` over the 7 routes of #428; page `/[locale]/(dashboard)/size-charts`. Match `docs/design/workshop-canvas/renders/SizeCharts|NewSizeChart|AutoGrade.desktop.png`, tokens only.

**Files**

- `hooks/`: `use-size-charts.ts` (list + standard chart), `use-size-chart.ts`, mutations create/update/delete/grade via `apiRequest` with schemas from `@tafsila/schemas`; export CSV is a download link to the existing export route.
- `components/`: `SizeChartList.tsx`, `SizeChartTable.tsx` (editable cells, base size marked, edited cells marked, inline rule message from the API `SIZE_CHART_*`/measurement errors, parsing with `parseCm` from `@tafsila/utils`), `NewSizeChartDialog.tsx` (start from standard / my copy / CSV via `parseCsvRows`; labelling; base size; sizes), `AutoGradeDialog.tsx` (base values, step per measurement, note "hand-edited values are kept", apply to N sizes, preview using `gradeChart` from utils), `ExportCsvButton` (labelled "Excel" with a note).
- Sidebar entry in `features/workshop-shell/nav.ts` (`WORKSHOP_PATHS`) + icon; messages ar/en `sizeCharts.*`; `/dev/workshop` section.
- Tests: component (cell edit, error inline, grading preview equals `gradeChart`), e2e `size-charts.spec.ts` (create from standard, edit a cell, grade, export CSV download content), snapshots ar/en desktop+mobile, `docs/test-cases/ui/size-charts.md`, screenshots `.../433` → `.../435/`.

**Reuse.** `gradeChart`, CSV codec, `parseCm`, `sortSizes` (`packages/utils`, moved there in #428) — grading runs on the server, UI only previews with the same function; `Table`, `Dialog`, `Tabs`, `Input`, `Select`; existing `use-default-size-chart.ts` for the standard chart read. Created: all components in this feature (existing size UI is admin-only `features/admin-sizes`, a different editor with a different API; checked — extending it would couple the workshop screen to admin routes).
**Decisions (ADR-435).** Cell edit saves on blur (PATCH whole chart row) with optimistic update; the standard chart is read-only with "copy and edit".
**Risks.** Wide table on mobile: horizontal scroll with sticky first column (RTL aware). Size M, build:sonnet, needs-interactive no.

## Deviations

- **Route group.** The page lives in `app/[locale]/(workshop)/size-charts` (the workshop shell group that #433 established), not `(dashboard)`; the sidebar entry and `WORKSHOP_PATHS` follow.
- **Export is client-side.** The CSV is written in the browser with `writeChartCsv` + `withBom` from `@tafsila/utils` (the same functions as the API's export route) instead of a link to `GET /api/size-charts/{id}/export`, because that route needs the bearer token and a plain link cannot send it. The file is identical.
- **No optimistic update.** A cell saves on blur with a PUT of the whole chart; the typed value stays in the box until the server answers, and a refused value stays with its message. Simpler than a rollback and the same to the eye.
- **"Sizes wanted" are read only.** The create API takes the sizes from the source (standard, copy or file), so the dialog shows them as chips and offers only the base size.
- **`Dialog` got `width="wide"`** (`packages/ui`), because the grade table and the new-chart form do not fit 448 px; tested in `overlay-layout.test.tsx`.
- **`ApiError.issues`** (`shared/api`): the bilingual rule messages of `details.issues` were dropped by the client, so the inline message could only be the generic one; now the table shows the rule's own message in the page language.
- **Component tests render static markup** (the repo has no DOM test library); interactions are covered by the pure `chart-grid` tests and the e2e flow.

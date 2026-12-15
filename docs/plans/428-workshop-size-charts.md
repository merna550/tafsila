# Plan #428 · Workshop size charts and auto-grade (API)

Plan comment: [issue #428](https://github.com/merna550/tafsila/issues/428#issuecomment-7735129381) (same text as below).

## Approach

`size_charts` already holds private charts (`owner_id`, ADR-24a); this issue adds their columns, moves their policies onto the workshop helper and adds a CRUD API next to the existing `GET /size-charts/default`. Two pieces become shared instead of being written a second time:

1. **CSV.** The admin chart CSV of #32 lives in `apps/web/src/features/admin-sizes/model/size-chart-csv.ts`. The splitter and the chart reader/writer move to `packages/utils` with the field list passed in, so the API (export and import) and both web screens use one codec. The web file keeps only the engine-validation and message step.
2. **Measurement checks.** Every saved chart goes through the existing `checkSizeChart` (`domain/size-chart-check.ts`, FR-MEAS-03, 422 `SIZE_CHART_INVALID` with the issues of every size).

Grading is a pure function in `packages/utils`; the service applies it, checks the result and either returns it (preview) or saves it.

## Data / migration

`supabase/migrations/20261216130000_workshop_size_charts.sql` (after #427's file; independent of it):

```sql
alter table public.size_charts
  add column labelling text not null default 'letters' check (labelling in ('letters', 'numbers', 'ages')),
  add column size_order text[],
  add column base_size text,
  add column edited jsonb not null default '{}' check (jsonb_typeof(edited) = 'object');
-- Same order as sortSizes (known letters first, then the rest by name); an admin may have added sizes beyond XXL.
update public.size_charts set size_order = (
  select array_agg(k order by array_position(array['XXS','XS','S','M','L','XL','XXL','3XL','4XL','5XL'], upper(k)) nulls last, k)
  from jsonb_object_keys(sizes) k);
update public.size_charts set base_size = case when 'M' = any (size_order) then 'M' else size_order[1] end;
alter table public.size_charts
  alter column size_order set not null, alter column base_size set not null,
  add constraint size_charts_order_size check (cardinality(size_order) between 1 and 30),
  add constraint size_charts_base_in_order check (base_size = any (size_order)),
  add constraint size_charts_name_length check (char_length(name) between 1 and 80);

drop policy size_charts_read on public.size_charts;
drop policy size_charts_own_write on public.size_charts;
create policy size_charts_read_system on public.size_charts for select to anon, authenticated using (owner_id is null);
create policy size_charts_select_own on public.size_charts for select to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('clients.read'))::uuid[])));
create policy size_charts_insert_own on public.size_charts for insert to authenticated
  with check (owner_id = any (((select private.workshop_owner_ids('clients.write'))::uuid[])));
create policy size_charts_update_own on public.size_charts for update to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('clients.write'))::uuid[])))
  with check (owner_id = any (((select private.workshop_owner_ids('clients.write'))::uuid[])));
create policy size_charts_delete_own on public.size_charts for delete to authenticated
  using (owner_id = any (((select private.workshop_owner_ids('clients.write'))::uuid[])));
-- size_charts_admin_write is unchanged; a workshop chart can never be is_default.
alter table public.size_charts add constraint size_charts_default_is_system check (not is_default or owner_id is null);
```

**Added beyond the issue:** `size_order` (the order a person reads the sizes in). `sizes` is `jsonb`, whose keys come back sorted by length and bytes, so "the size above M" cannot be known from it, and kids' or numbered labels have no fixed order. It is set at creation (standard chart order, CSV header order, the copied chart's order) and changed only with the sizes. The API checks that `size_order` and the keys of `sizes` are the same set.

`edited` is `{ "<size>": ["waist", …] }`: cells changed by hand. The service computes it: on `PUT`, every cell that differs from the stored value is added (base row excluded: it is the source of grading). Grading never overwrites those cells.

## API contract

`packages/schemas/src/size-chart.ts` (existing exports unchanged):

- `sizeLabellingSchema` = `letters | numbers | ages`; `MAX_CHART_SIZES = 30`; size label trimmed 1-12.
- `workshopSizeChartSchema` `{ id, name, labelling, sizeOrder, baseSize, sizes, edited, isSystem, updatedAt }`; list item `{ id, name, labelling, baseSize, sizeCount, isSystem, updatedAt }`.
- `createSizeChartInputSchema` `{ name, labelling, baseSize?, from }`, `from` a discriminated union: `{ kind: "standard" }` (copy of the system default) · `{ kind: "copy", chartId }` (one of hers, or the system chart) · `{ kind: "csv", csv: string ≤ 64 KB }` (the #32 format: `measurement,S,M,…`, rows by measurement key, centimetres; BOM, `;` and Arabic digits accepted). `baseSize` defaults to the middle size.
- `updateSizeChartInputSchema` (`PUT`, whole chart): `{ name, labelling, baseSize, sizeOrder, sizes }`.
- `gradeSizeChartInputSchema` `{ steps: Partial<Record<MeasurementField, int −100..100 mm>>, apply: boolean }` (at least one step); response `{ chart, warnings }` (preview not saved when `apply` is false).

Routes (`routes/size-charts.ts`; `/size-charts/default` registered first so `{id}` never catches it):

| Method | Path                       | Result                                                                                         |
| ------ | -------------------------- | ---------------------------------------------------------------------------------------------- |
| GET    | `/size-charts`             | system default + her charts (not paged: a workshop has a handful)                              |
| POST   | `/size-charts`             | 201 chart + `warnings`; 422 `SIZE_CHART_INVALID` / `SIZE_CHART_CSV_INVALID`; 404 foreign copy  |
| GET    | `/size-charts/{id}`        | chart (system or hers), else 404                                                               |
| PUT    | `/size-charts/{id}`        | 200 + `warnings`; system chart → 403 `FORBIDDEN`; foreign → 404                                |
| DELETE | `/size-charts/{id}`        | 204; system → 403; foreign → 404                                                               |
| POST   | `/size-charts/{id}/grade`  | preview or save; system → 403 when `apply`, preview allowed                                    |
| GET    | `/size-charts/{id}/export` | `text/csv; charset=utf-8`, BOM, `Content-Disposition: attachment; filename*=UTF-8''<name>.csv` |

New error (catalogue + `docs/errors.md`): `SIZE_CHART_CSV_INVALID` 422, `details.problems` = the reader's problems (`header`, `noSizes`, `duplicateSize`, `unknownRow`, `duplicateRow`, `missingRow`, `cell` with line, size and field) — ar: «ملف المقاسات فيه أخطاء، راجعي السطور المذكورة» / en: "The size chart file has errors; check the listed lines". Engine problems in a well-formed file stay `SIZE_CHART_INVALID`.

## Files

Change:

- `apps/web/src/features/admin-sizes/model/size-chart-csv.ts` (+ test): keep `importChartCsv(text, locale)` (adds the engine step) and re-export the writer; the splitter, quoting, header/body reading and writing move out. `size-order.ts`: `sortSizes` moves to utils (re-export kept so imports do not churn).
- `apps/web/src/features/measurements/model/field-groups.ts`: `ALL_FIELDS` stays the display order; a test asserts it has the same members as `MEASUREMENT_FIELDS`.
- `apps/web/src/features/measurements/model/units.ts`: `parseCm` moves to `packages/utils/src/units.ts` (it only uses utils); re-export kept.
- `packages/schemas/src/measurements.ts`: export `MEASUREMENT_FIELDS` (display order, same as the web form) and `OPTIONAL_MEASUREMENT_FIELDS`. `packages/schemas/src/size-chart.ts` (+ test).
- `packages/utils/src/index.ts`, `units.ts` (+ `parseCm` tests moved).
- `packages/api/src/ports/size-chart-repository.ts`: `list`, `get`, `create`, `replace`, `remove` for workshop charts (existing default methods unchanged).
- `packages/api/src/adapters/supabase/schema.ts`, `size-chart-repository.ts`, `database.types.ts`; `adapters/memory/size-chart-repository.ts`, `memory-store.ts`. The admin `replaceDefault` now also writes `size_order = sortSizes(keys)` and keeps `base_size` (`M`, else the first size), or the new checks would refuse an admin who adds or removes a size.
- `packages/api/src/routes/size-charts.ts`; `packages/api/src/domain/errors.ts`, `docs/errors.md`.
- `packages/api/openapi.json`, `postman/journey.json` (create from standard, grade preview, apply, export), `postman/err-cases.json` (bad CSV 422, edit system chart 403, foreign chart 404), collection.
- `supabase/seed.sql`: one pro-user chart "عبايات المصنع" (`numbers` 50-58, base 54) graded from the standard M; `docs/backend/seed-data.md`.
- `docs/SRS.md` FR-WS-14/15 (API names, `size_order`), FR-MEAS-01 (private charts in M10, not "after launch"), §8 routes; `docs/backend/README.md`.

Create:

- `packages/utils/src/csv.ts` (+ test): `parseCsvRows`, `toCsvLine`, `withBom`, `stripBom`. **Shared with #429**: whichever of the two builds first moves it; the other reuses it.
- `packages/utils/src/size-chart-csv.ts` (+ test): `writeChartCsv(chart, fields)`, `readChartCsv(text, { fields, optional })` → `{ sizes, values, problems }` (moved from the web file; generic over field names so utils does not depend on schemas).
- `packages/utils/src/size-grading.ts` (+ `size-grading.test.ts`, fast-check): `gradeChart({ sizes, sizeOrder, baseSize, edited, steps })` → new sizes. Size at distance k from the base: `base + k × step`, rounded to whole mm; fields without a step keep their current value; edited cells and the base row are kept. Checked `size-grid.ts` in admin-sizes: it lays out the grid for editing, no maths.
- `packages/api/src/services/workshop-size-charts.ts` (list, get, create, replace, delete, grade, export; `markEdited` helper). Checked `get-default-size-chart.ts`/`update-default-size-chart.ts`: admin-only default chart with audit, a different rule set; they stay.
- `packages/api/src/routes/size-charts-workshop.test.ts`; `supabase/tests/database/workshop-size-charts.test.sql`.
- `docs/backend/tutorials/workshop-size-charts.md`; `docs/test-cases/api/428-workshop-size-charts.md`; `docs/decisions/428-workshop-size-charts.md` (by the build).

## Reuse

- `checkSizeChart` + `SizeChartInvalidError` (`domain/size-chart-check.ts`) for FR-MEAS-03 on create, put and grade.
- `sizeChartSchema`, `measurementsSchema` (schemas); `formatCm`, `cmToMm`, `toAsciiDigits` (utils).
- CSV format and parser of #32 (moved, not rewritten); `sortSizes` for the standard chart's order.
- RLS form of #424; `FORBIDDEN` and `NotFoundError` for the system chart and foreign charts (no new codes for them).

## Test plan

Unit (`size-grading.test.ts`): base M bust 960, step 40, order S..XXL → S 920, L 1000, XXL 1080; `edited: { L: ["bust"] }` keeps L bust; field without step unchanged. Properties (fast-check, any order ≤ 30, any base, steps −100..100): base row unchanged; edited cells unchanged; for step > 0 non-edited values strictly increase along the order.

Unit (`csv.test.ts`, `size-chart-csv.test.ts`): the existing admin cases move with the code; `writeChartCsv` then `readChartCsv` gives the same chart; BOM and `;` files; header order kept.

Route tests (memory app): create from standard → 5 sizes, base M; from copy of own chart; from CSV (exported text) → same sizes and order; CSV with a bad cell → 422 `SIZE_CHART_CSV_INVALID` with line; size with `highBust > bust` → 422 `SIZE_CHART_INVALID`; PUT changes M waist → `edited.M` contains `waist`; grade preview does not save; grade apply keeps the edited cell; export has BOM, `text/csv`, Arabic name in `filename*`; PUT/DELETE/grade-apply on the system chart → 403; user B → 404 on every `{id}` route and her list has no A charts; no token → 401.

Drizzle DB test: create, replace and delete as the user; system chart update refused by RLS (0 rows → service 403 path).

pgTAP (`workshop-size-charts.test.sql`): A sees system + own, not B's; `anon` sees only the system chart; A cannot insert with `owner_id` = B; A cannot update or delete the system chart (0 rows); `is_default` with an owner refused; `base_size` outside `size_order` refused; 31 sizes refused; admin can still write the system chart.

Permission matrix:

| Caller     | GET list / one      | POST    | PUT / DELETE own | PUT / DELETE / grade system | export own |
| ---------- | ------------------- | ------- | ---------------- | --------------------------- | ---------- |
| owner      | system + own        | 201     | 200 / 204        | 403                         | 200        |
| other user | system + hers / 404 | 201 own | 404              | 403                         | 404        |
| no token   | 401                 | 401     | 401              | 401                         | 401        |
| anon (DB)  | system row only     | refused | refused          | refused                     | —          |

Manual test cases (`docs/test-cases/api/428-workshop-size-charts.md`): TC-API-428-01 create from standard in Postman; -02 export, open in Excel, Arabic name and numbers readable; -03 import the exported file → same chart; -04 edit one cell, grade, the cell kept; -05 try to edit the system chart → 403; -06 hobby token reads a pro chart → 404.

## Risks

- **Moving the admin CSV breaks the admin screen:** the admin tests move with the code and still run; `importChartCsv`'s signature stays.
- **Two orders of measurement fields:** `MEASUREMENT_FIELDS` in schemas, `ALL_FIELDS` in the web; a test asserts the same set.
- **Big CSV bodies:** capped at 64 KB and 30 sizes by Zod; the API body limit already applies.
- **Overlap with #429** on `packages/utils/src/csv.ts`: build in either order, second one reuses.
- Rebase conflicts in `openapi.json`, Postman and `errors.ts` with #427/#429: regenerate, do not hand-merge.

## Size and labels

Size **L** rather than M: seven routes plus moving the CSV codec, `parseCm` and `sortSizes` out of the web app. `build:sonnet` still right (no new pattern, all steps spelled out). `needs-interactive`: no. No `needs:decision`.

## Decisions (the build writes them)

`docs/decisions/428-workshop-size-charts.md`: a `size_order` column (jsonb key order is not reading order); `edited` computed by the API from changed cells, base row never "edited"; grading linear per step from the base, whole mm, fields without a step untouched; workshop charts read with `clients.read`, written with `clients.write`; the system chart answers 403 to a workshop write (it is visible, so 404 would be wrong); CSV codec moved to `packages/utils` with the field list passed in; CSV errors are `SIZE_CHART_CSV_INVALID` (422), engine errors stay `SIZE_CHART_INVALID`; no cap on charts per workshop in v1.

## Deviations

- The workshop update schema is `updateWorkshopSizeChartInputSchema`, because `updateSizeChartInputSchema` is already the admin default-chart body (`packages/schemas/src/admin.ts`). All workshop chart schemas live in `packages/schemas/src/workshop-size-chart.ts` (they import the admin warning schema, so they cannot live in `size-chart.ts` without a cycle).
- Name length check is 1-120, not 1-80: the admin chart name already allows 120 and the check must not break an admin rename.
- `MeasurementField` and `MEASUREMENT_FIELDS` are exported from `packages/schemas/src/measurements.ts`; the web keeps its own `ALL_FIELDS` order and a test asserts they are equal.
- The reader in `packages/utils` also reports the `empty` problem (the web file did before), so the web only adds the engine step.
- `fast-check` became a dev dependency of `packages/utils` (property tests of `gradeChart`).
- Lint limits (60 lines per function, 300 per file) made the repositories split: `adapters/memory/workshop-size-charts.ts`, `adapters/supabase/workshop-size-chart-queries.ts`, `adapters/supabase/size-charts-schema.ts`, `adapters/chart-defaults.ts`.
- Existing pgTAP `rls.test.sql` inserts now give `size_order` and `base_size` (the new columns are `not null`).
- `POST`, `PUT` and grade all answer `{ chart, warnings }`.
- A graded value outside 50-2500 mm is `VALIDATION_FAILED` (`details.fields["sizes.<size>.<field>"]`).

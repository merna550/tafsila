## Plan — #443 Ready size from a workshop chart for an order

**Approach.** New route creating a measurement set from a chart row plus at most one override, validated with the engine rule `validateMeasurements`; new-order drawer option uses it.

**Files**

- Code-search facts: `measurement_sets` has `size_label` but **no `source` column**; save path is `services/save-measurement-set.ts`, schemas `packages/schemas/src/measurement-sets.ts`, engine `validateMeasurements` (`packages/engine/src/measurements/validate-measurements.ts`). This issue does not need `source` (label carries "<chart> · <size>"); #445 adds `source` later.
- `packages/schemas/src/measurement-sets.ts`: `createSetFromChartInputSchema { clientId?, chartId, size, overrides (record, ≤1 key) }`.
- `services/create-measurements-from-chart.ts`: load workshop chart (`workshop-size-charts` service/repository, 404 other owner), take the row for `size` (404 `SIZE_CHART_SIZE_NOT_FOUND` new code or reuse `NOT_FOUND`), apply override, run `validateMeasurements` → on failure throw `ValidationError` with the rule message (same shape the chart editor shows), then save through the existing `save-measurement-set` (label `"<chart> · <size>"`, `sizeLabel`, `clientId`). Route in `routes/measurements.ts`: `POST /api/measurements/from-chart`.
- Web `features/orders/components/OrderFormDialog.tsx`: new measurements option "ready size from chart <name>" → chart select (`useSizeCharts`, #435), size select (chart sizes), one override field (measurement select + cm input, `parseCm`); on submit call the route, then create the order with `measurementSetId` (field exists, #425/#427). Inline rule error via `ApiError.issues`.
- OpenAPI, Postman, path-list test, tutorial, SRS FR-WS-07, ADR-443, test cases, screenshots `…/443/`, e2e (`order-from-chart.spec.ts`: pick chart/size, override length, order linked).

**Reuse.** Chart service + `gradeChart` data model (#428), `validateMeasurements`, `save-measurement-set`, `OrderFormDialog` (#433), size-chart hooks (#435), `ApiError.issues`. Created: only the from-chart use case and drawer option.
**Decisions (ADR-443).** Override of more than one key is rejected (422) to keep the "ready size" meaning. Created sets are real sets, visible on the client's measurements tab.
**Tests.** Unit: row + override equals set; invalid override returns rule message; unknown size; other owner's chart 404; clientId of another owner 404. Route integration, component test, e2e. TC-ORD-443-*.
**Risks.** Chart units (mm vs cm) — charts store cm? verify in `gradeChart` and convert once in the service (property test round trip). Size S, build:sonnet.

## Deviations

- **Units checked, no conversion.** Chart rows and measurement sets both store millimetres (`unit: "mm"`), so the service copies the row as is. The drawer takes the override in centimetres (`parseCm`) and sends millimetres; the conversion lives only in the web form.
- **No new error code for an unknown size.** It reuses `NOT_FOUND` (404).
- **One save path.** The service calls `saveMeasurementSet`, which already runs the engine rules and throws `MEASUREMENTS_INVALID` with the rule messages, instead of calling `validateMeasurements` again.
- **At most one override is checked by the schema** (`VALIDATION_FAILED`), not by the service.

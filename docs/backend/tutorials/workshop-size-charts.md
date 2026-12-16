# Workshop size charts: create, grade, import and export (FR-WS-14, FR-WS-15)

A workshop keeps its own size charts next to Tafsila's read-only standard chart. Decision: [428](../../decisions/428-workshop-size-charts.md). Examples use the seeded pro user (`pro@tafsila.test`), who has the chart "عبايات المصنع" (numbers 50-58, base 54).

## Create

```bash
curl -X POST "$API/api/size-charts" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"name":"Shop dresses","labelling":"letters","from":{"kind":"standard"}}'
```

`from` is one of:

- `{ "kind": "standard" }`: a copy of Tafsila's chart (S to XXL, base M).
- `{ "kind": "copy", "chartId": "..." }`: a copy of one of your charts or the standard chart.
- `{ "kind": "csv", "csv": "measurement,S,M\r\nbust,84,92\r\n..." }`: the file format below.

`baseSize` is optional; it defaults to M, or the middle size. The answer is `{ chart, warnings }`: warnings are engine hints (the chart is saved); an impossible value is `422 SIZE_CHART_INVALID` and nothing is saved.

## The CSV format

One row per measurement (camelCase key), one column per size, centimetres. The first cell of the file is `measurement`. A byte order mark, `;` as the separator and Arabic digits are accepted. `underBust` may be empty; every other row and cell is required. Problems come back as `422 SIZE_CHART_CSV_INVALID` with `details.problems` (each has a `kind`, and the line, size and measurement where they apply).

Export gives the same format: `GET /api/size-charts/{id}/export` (UTF-8 with a byte order mark so Excel shows Arabic; the file name is in `filename*`). Importing an exported file gives the same chart.

## Edit

`PUT /api/size-charts/{id}` replaces the whole chart: `name`, `labelling`, `baseSize`, `sizeOrder` and `sizes` (the order and the keys of `sizes` must be the same set, at most 30). Every cell that differs from the stored value is remembered in `edited`; the base row is never remembered.

## Grade

```bash
curl -X POST "$API/api/size-charts/$ID/grade" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"steps":{"bust":40,"highBust":40,"hip":40},"apply":false}'
```

The size k places from the base gets `base + k * step` (whole millimetres, step -100 to 100). A measurement without a step, the base size and edited cells stay as they are. `apply: false` returns the preview and saves nothing; `apply: true` saves it.

## Who can do what

The standard chart can be read, copied and previewed by everyone; changing, deleting or applying grading to it is `403 FORBIDDEN`. Another workshop's chart is `404`. Reading needs `clients.read` and writing `clients.write` on the workshop (ADR-424).

## A ready size for an order (FR-WS-07)

```bash
curl -X POST "$API/api/measurements/from-chart" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"chartId":"'$CHART'","size":"M","clientId":"'$CLIENT'","overrides":{"waistToFloor":1100}}'
```

Decision: [443](../../decisions/443-size-from-chart.md). The answer is a normal measurement set (201) labelled "<chart> · <size>" with `sizeLabel` and `warnings`; pass its `id` as `measurementSetId` when creating the order. Values are millimetres (the chart stores them that way). `overrides` holds at most one measurement; a value that breaks an engine rule is `422 MEASUREMENTS_INVALID`, an unknown size, chart or client is `404`.

# ADR-428 · 2026-12-16 · Workshop size charts and auto-grade

**Context:** A workshop keeps private size charts next to the read-only standard chart and fills them from one base size (FR-WS-14, FR-WS-15, issue #428; ADR-410 point 11 moved `size_charts.owner_id` from "after launch" into M10).
**Decision:**

1. `size_charts` gets a `size_order` column: JSON object keys come back sorted by length and bytes, so the order a person reads the sizes in cannot be derived, and kids or numbered labels have no fixed order. The API checks that `size_order` and the keys of `sizes` are the same set (at most 30). The admin default chart gets its order from `sortSizes`, and its base is "M" when present.
2. `edited` (`{ size: [measurement] }`) is computed by the API: on `PUT`, every cell of an existing size that differs from the stored value is added; the base row is never marked, because it is the source of grading. A new size is not marked.
3. Grading is linear per step from the base size: the size k places away gets `base + k * step`, rounded to whole millimetres. A measurement without a step, the base row and edited cells are untouched. A graded value outside the allowed range is `VALIDATION_FAILED`; a size the engine rejects is `SIZE_CHART_INVALID`.
4. Workshop charts are read with `clients.read` and written with `clients.write` (ADR-424 helper). A chart with an owner can never be the default (`size_charts_default_is_system`).
5. The system chart is visible to everyone, so a workshop write on it answers 403 `FORBIDDEN` (404 would be wrong); a preview grade of it is allowed. Another workshop's chart is 404.
6. The CSV codec moved to `packages/utils` with the measurement names passed in (`csv.ts`, `size-chart-csv.ts`), together with `parseCm` and `sortSizes`; the admin screen and the API use the same code. An unreadable file is `SIZE_CHART_CSV_INVALID` (422, `details.problems`); engine problems in a well-formed file stay `SIZE_CHART_INVALID`. The export starts with a byte order mark so Excel shows Arabic.
7. No cap on the number of charts per workshop in v1.
   **Reason:** One codec and one order rule avoid two copies that drift; letting the API compute `edited` keeps the screens simple and the rule testable.
   **Alternatives:** deriving the order from the labels (fails for ages and numbers); the client sending `edited` (can be forged or forgotten); 404 for the system chart (hides a chart the user can see).

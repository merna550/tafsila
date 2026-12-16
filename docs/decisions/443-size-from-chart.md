# ADR-443 · 2026-12-16 · Ready size from a workshop chart for an order

**Context:** #443 lets an order use a size from the workshop's chart (FR-WS-07) with one value changed, instead of measuring.

**Decision:**

- `POST /api/measurements/from-chart { clientId?, chartId, size, overrides }` creates a real measurement set (label "<chart> · <size>", `size_label` = the size) and answers 201 with the set and its warnings. It is the same set as one typed by hand: it shows on the client's measurements tab and can be edited or deleted.
- Chart rows and sets both store millimetres, so the row is copied as it is and `overrides` are millimetres. The web form takes centimetres and converts once with `parseCm`.
- `overrides` holds at most one measurement (schema, `VALIDATION_FAILED`): a ready size with several changes is a custom set, and the form for that already exists. An unknown measurement name is refused the same way.
- The engine rules run through `saveMeasurementSet`: an impossible result is `422 MEASUREMENTS_INVALID` with the rule messages in both languages, and nothing is stored. A suspicious one is saved with `warnings`.
- A chart, size or client that is not hers answers 404 (the standard chart is readable by everyone). There is no `source` column on sets yet; #445 adds it.
- The drawer saves the set first and then creates the order with `measurementSetId`. If the order then fails, the set stays (it is hers and visible on the client); creating it twice is harmless.

**Reason:** reuses the save path and the engine rules; all easy to change.

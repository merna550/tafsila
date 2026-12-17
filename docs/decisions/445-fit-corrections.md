# ADR-445 · 2026-12-17 · Fit corrections: deltas on measurements, applied atomically

**Context:** #445 records what was pinned at the fitting and puts it back into the pattern (FR-WS-21, FR-WS-22). ADR-002 says geometry only comes from the engine.

**Decision:**

- A correction is `(measurement key, delta in mm, note)`, at most 20 cm either way, never zero, one pending per measurement. Applied corrections stay as history (`applied_version_id`).
- Apply starts from the measurements of the order's linked version (else the design's current version), adds the deltas, validates them (shape, then the engine's measurement rules), drafts the pattern, and only if all pass writes the new set (`source = 'fitting'`, label `fitting <Cairo date>`), the new version, the order links and the applied marks in one transaction. `PATTERN_INVALID`, `MEASUREMENTS_INVALID` and `VALIDATION_FAILED` save nothing. No linked pattern: `FIT_NO_PATTERN` (409), the notes stay.
- `updateClient: true` gives the set the order's client (her newest); false leaves it with no client, reachable through the order.
- Versions are free (ADR-365 point 1); apply writes through the same append logic as save-version.
- Hint: the client's three most recent orders that have any correction must all correct the same measurement in the same direction; an order that left it alone breaks the run. Suggested value = her newest stored value + the average delta rounded to 5 mm.
- Fitting photos (front, back) are two path columns on the order under `<owner>/<order>/fit/` in `order-photos`, checked by a strict regex in the database.
- Private DB errors with bound values go through `safeDbError`; mutations require `canEdit`.

**Reason:** deltas keep the engine the only source of geometry; one transaction after validation means a refused pattern can never leave a half-applied fitting.

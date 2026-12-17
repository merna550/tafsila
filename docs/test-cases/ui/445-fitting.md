# Test cases — Fitting screen

| Field        | Value                   |
| ------------ | ----------------------- |
| Issue        | #445                    |
| SRS          | FR-WS-21, FR-WS-22      |
| Area         | ui                      |
| Last updated | 2026-12-17 (by this PR) |

## Test data

An order at the fitting stage whose client has a measurement set and a pattern linked to the order (seeded workshop data, `docs/backend/seed-data.md`). The e2e spec mocks the API on `/dev/workshop/orders/<id>/fitting` so it needs no sign-in.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                             | Priority | Preconditions                             | Steps                                                                                | Expected result                                                                                                 | Automated by                         | dev | staging |
| ------------- | --------------------------------- | -------- | ----------------------------------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------- | ------------------------------------ | --- | ------- |
| TC-FIT-445-01 | Record corrections with the steps | High     | Order at fitting, pattern linked          | 1. Open the fitting screen. 2. Pick "waist" in the list. 3. Press minus three times. | The value reads −1.5; the marks list shows mark 1 with −1.5; the rows are saved by themselves (PUT).            | `e2e/fitting.spec.ts`                | ⬜  | ⬜      |
| TC-FIT-445-02 | Affected pieces and next version  | High     | Same                                      | After 01, wait for the save.                                                         | Changed pieces appear as chips; the line names "Version 3 stays as it is… saved as version 4".                  | `e2e/fitting.spec.ts`                | ⬜  | ⬜      |
| TC-FIT-445-03 | Apply to pattern                  | High     | Same                                      | Press "Apply to pattern → version 4" with the "newest measurements" box ticked.      | One apply request with `updateClient: true`; a success toast names version 4; the rows are cleared.             | `e2e/fitting.spec.ts`                | ⬜  | ⬜      |
| TC-FIT-445-04 | Hint accepted                     | Medium   | Last 3 orders corrected the waist smaller | Press "Update her permanent measurement → 72.0 cm".                                  | The accept request is sent for the waist; a toast confirms.                                                     | `e2e/fitting.spec.ts`                | ⬜  | ⬜      |
| TC-FIT-445-05 | Refused pattern                   | High     | The API answers PATTERN_INVALID           | Press apply.                                                                         | A red notice says nothing was applied or saved; the rows stay.                                                  | `e2e/fitting.spec.ts`                | ⬜  | ⬜      |
| TC-FIT-445-06 | Corrections changed meanwhile     | Medium   | The API answers FIT_CORRECTIONS_CHANGED   | Press apply.                                                                         | A warning toast says to check again; the screen reloads the server's rows.                                      | `e2e/fitting.spec.ts`                | ⬜  | ⬜      |
| TC-FIT-445-07 | No linked pattern                 | High     | Order without a pattern                   | Open the screen.                                                                     | A note explains only notes can be saved; apply is disabled; "Save as note only" works and returns to the order. | `e2e/fitting.spec.ts`                | ⬜  | ⬜      |
| TC-FIT-445-08 | Step limits and zero rows         | Medium   | —                                         | Step past ±20 cm; step a row back to 0.0.                                            | The value stops at ±20.0; a 0.0 row is not saved.                                                               | `model/fit-draft.test.ts`            | ⬜  | ⬜      |
| TC-FIT-445-09 | Entry from the order page         | Medium   | Order at fitting                          | Open the order page.                                                                 | A "Fitting corrections" button shows only at the fitting stage and opens `/orders/{id}/fitting`.                | manual only                          | ⬜  | ⬜      |
| TC-FIT-445-10 | Fitting photos                    | Medium   | —                                         | Add a front photo, reload, remove it.                                                | The picture shows in the front place after reload and is gone after removing.                                   | manual only                          | ⬜  | ⬜      |
| TC-FIT-445-11 | Arabic RTL and mobile             | Medium   | —                                         | View in Arabic at 390 px.                                                            | Layout mirrors; marks and photos come first; no horizontal scroll; steppers are 44 px targets.                  | `docs/test-cases/ui/screenshots/445` | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

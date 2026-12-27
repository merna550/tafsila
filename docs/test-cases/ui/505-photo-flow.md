# Test cases — Photo flow in the workshop look

| Field        | Value                             |
| ------------ | --------------------------------- |
| Issue        | #505                              |
| SRS          | FR-DES-01 to FR-DES-05, FR-DES-07 |
| Area         | ui                                |
| Last updated | 2026-12-27 (by PR for #505)       |

## Test data

A signed-in account with one client. Screenshots: `screenshots/505/` (ar and en, desktop and 390px, mocked API).

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                          | Priority | Preconditions       | Steps                                     | Expected result                                                              | Automated by                                                                                   | dev | staging |
| ------------ | ------------------------------ | -------- | ------------------- | ----------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | --- | ------- |
| TC-UI-505-01 | Header and steps               | High     | Signed in           | Open the photo step, analysing and review | Same header; the photo step is current on the first two, review on the third | `e2e/upload-design.spec.ts`, `e2e/confirm-design.spec.ts`, `upload-design-components.test.tsx` | ⬜  | ⬜      |
| TC-UI-505-02 | Upload one and three photos    | High     | Signed in           | Add 1 then 3 photos                       | Tiles show; start is enabled with a front photo                              | `e2e/upload-design.spec.ts`                                                                    | ⬜  | ⬜      |
| TC-UI-505-03 | Analysing, slow, failed, retry | High     | A started analysis  | Wait; force a slow and a failed run       | Steps, notes and actions match each phase                                    | `analysis-view.test.ts`, manual                                                                | ⬜  | ⬜      |
| TC-UI-505-04 | Review shows my photo          | High     | A finished analysis | Open the review                           | The front photo shows beside the rows                                        | `e2e/confirm-design.spec.ts`                                                                   | ⬜  | ⬜      |
| TC-UI-505-05 | Photo fails to load            | High     | A finished analysis | Fail the photo list; break the image      | "Photo not available"; rows and "Next" still work                            | `e2e/confirm-design.spec.ts`                                                                   | ⬜  | ⬜      |
| TC-UI-505-06 | Review left open 5+ minutes    | Medium   | A finished analysis | Leave the tab open, return                | The photo still loads (URLs refreshed)                                       | `use-design-photos.test.ts`, manual                                                            | ⬜  | ⬜      |
| TC-UI-505-07 | Low confidence blocks next     | High     | A not-sure feature  | Open the review                           | Row outlined with text; "Next" disabled until confirmed                      | `e2e/confirm-design.spec.ts`                                                                   | ⬜  | ⬜      |
| TC-UI-505-08 | Change with option cards       | High     | A finished analysis | Press "Change" and pick a card            | The value changes                                                            | `e2e/confirm-design.spec.ts`                                                                   | ⬜  | ⬜      |
| TC-UI-505-09 | Another photo                  | Medium   | The review          | Press "Another photo"                     | The photo step opens                                                         | `e2e/confirm-design.spec.ts`                                                                   | ⬜  | ⬜      |
| TC-UI-505-10 | Phone 390 px, ar and en        | Medium   | Signed in           | Open the three screens                    | No horizontal scroll; targets at least 44 px                                 | `e2e/confirm-design.spec.ts`, `e2e/upload-design.spec.ts`                                      | ⬜  | ⬜      |
| TC-UI-505-11 | Keyboard                       | Medium   | Signed in           | Tab through the three screens             | Visible focus; order follows the page                                        | manual                                                                                         | ⬜  | ⬜      |

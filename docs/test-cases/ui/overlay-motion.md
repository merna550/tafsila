# Test cases — Overlay motion

| Field        | Value                   |
| ------------ | ----------------------- |
| Issue        | #517                    |
| SRS          | NFR UI polish           |
| Area         | ui                      |
| Last updated | 2026-12-27 (by PR #517) |

## Test data

Storybook (`pnpm --filter @tafsila/ui storybook`) or the staging app.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                      | Priority | Preconditions    | Steps                                            | Expected result                                                         | Automated by                     | dev | staging |
| ------------ | -------------------------- | -------- | ---------------- | ------------------------------------------------ | ----------------------------------------------------------------------- | -------------------------------- | --- | ------- |
| TC-UI-517-01 | Dialog open and close feel | High     | Any dialog       | Open and close a dialog                          | Overlay fades, panel rises and scales in; closes with a quick fade      | `packages/ui/e2e/motion.spec.ts` | ⬜  | ⬜      |
| TC-UI-517-02 | Sheet in RTL and LTR       | High     | A sheet          | Open a start sheet in ar, then in en             | Slides from the start edge (right in ar, left in en); bottom from below | `packages/ui/e2e/motion.spec.ts` | ⬜  | ⬜      |
| TC-UI-517-03 | Select, tooltip, toast     | Medium   | Form with select | Open a select, hover a tooltip, trigger a toast  | Each fades in with a small rise and leaves smoothly                     | manual                           | ⬜  | ⬜      |
| TC-UI-517-04 | Reduce motion              | High     | OS reduce motion | Turn the OS setting on, open every overlay above | They appear and disappear at once, nothing stays on screen              | `packages/ui/e2e/motion.spec.ts` | ⬜  | ⬜      |
| TC-UI-517-05 | Phone width                | Medium   | 375 px           | Open a sheet and a dialog                        | No horizontal scroll, no jump while opening                             | `packages/ui/e2e/motion.spec.ts` | ⬜  | ⬜      |

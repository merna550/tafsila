# Test cases — Pattern editor prototype (spike)

| Field        | Value                                          |
| ------------ | ---------------------------------------------- |
| Issue        | #541                                           |
| SRS          | FR-EDIT-03, FR-EDIT-05, FR-EDIT-07, FR-EDIT-12 |
| Area         | ui                                             |
| Last updated | 2026-12-28 (by #541)                           |

## Test data

The prototype is only on the branch `prototype/541-pattern-editor`. Check it out, run `pnpm install && pnpm dev:all` and open `/ar/dev/pattern-editor`. It needs no login, opens the seed dress and saves nothing. These cases are repeated on the real screen in phases P1c and P3a.

| Name  | Value                                                                                                   |
| ----- | ------------------------------------------------------------------------------------------------------- |
| Photo | Your own photo of a paper piece with a rectangle of known size around it. Keep it out of the repository |

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue). "Automated by" files are on the prototype branch.

| ID           | Title                   | Priority | Preconditions              | Steps                                                                               | Expected result                                                    | Automated by                                           | dev | staging |
| ------------ | ----------------------- | -------- | -------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------ | --- | ------- |
| TC-UI-541-01 | Move a point            | High     | Page open on a real device | 1. Drag a point with mouse, finger and pen                                          | The point and the dashed cut line follow; the page does not scroll | `e2e/pattern-editor-spike.spec.ts` (mouse only)        | ⬜  | ⬜      |
| TC-UI-541-02 | Allowance of one edge   | High     | Page open                  | 1. Set one edge to 3 cm, leave the others                                           | Only the cut line of that edge moves out                           | `e2e/pattern-editor-spike.spec.ts` (cut line changes)  | ⬜  | ⬜      |
| TC-UI-541-03 | Undo and redo           | High     | 10 edits made              | 1. Undo 10 times 2. Redo 10 times                                                   | First the original drawing, then the edited one                    | `commands.test.ts`, `e2e/pattern-editor-spike.spec.ts` | ⬜  | ⬜      |
| TC-UI-541-04 | Print an edited piece   | High     | A printer with A4 paper    | 1. Move a point 2. Export PDF 3. Print at 100%                                      | The 10 cm square measures 10 cm                                    | manual only                                            | ⬜  | ⬜      |
| TC-UI-541-05 | Measure on a real photo | High     | The photo above            | 1. Choose the photo 2. Mark the 4 corners, type the size 3. Measure a line you know | Within 2 mm over 50 cm; otherwise write the error in the log       | `e2e/pattern-editor-spike.spec.ts` (synthetic photo)   | ⬜  | ⬜      |
| TC-UI-541-06 | Arabic display          | High     | `/ar/dev/pattern-editor`   | 1. Repeat 01 and 03                                                                 | Buttons and panels are mirrored, the drawing is not                | `e2e/pattern-editor-spike.spec.ts`                     | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

# Test cases - Pattern editor

| Field        | Value                                          |
| ------------ | ---------------------------------------------- |
| Issue        | #550                                           |
| SRS          | FR-EDIT-01, FR-EDIT-02, FR-EDIT-03, FR-EDIT-05 |
| Area         | ui                                             |
| Last updated | 2026-12-29 (by the PR of #550)                 |

## Test data

A saved dress, size M. Open its version and press "فتح في المحرر" ("Open in the editor"). Use a screen of 1024 px or wider.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                                  | Priority | Preconditions   | Steps                                                                                       | Expected result                                                                                            | Automated by                                                     | dev | staging |
| ------------ | -------------------------------------- | -------- | --------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | --- | ------- |
| TC-UI-550-01 | Open a saved version                   | High     | Saved dress     | 1. Open the version. 2. Open the editor.                                                    | Every piece is there and none covers another                                                               | `e2e/pattern-editor.spec.ts`                                     | ⬜  | ⬜      |
| TC-UI-550-02 | Drag a node with mouse, finger and pen | High     | Editor open     | 1. Choose a piece. 2. Press "Edit nodes". 3. Drag a node with each.                         | The stitch line follows at once and the cut line right after it                                            | `e2e/pattern-editor.spec.ts`, `e2e/pattern-editor-touch.spec.ts` | ⬜  | ⬜      |
| TC-UI-550-03 | Zoom from far to near                  | Medium   | Editor open     | 1. Zoom from all pieces to one node and back.                                               | Lines keep their weight and curves stay smooth                                                             | -                                                                | ⬜  | ⬜      |
| TC-UI-550-04 | Snapping                               | High     | Node tool       | 1. Drag a node near another node. 2. Near the middle of a line. 3. Level with another node. | Pink square, green triangle, orange sign with a guide; the length beside the line is right                 | `e2e/pattern-editor.spec.ts` (point)                             | ⬜  | ⬜      |
| TC-UI-550-05 | Undo and redo ten edits                | High     | Editor open     | 1. Make ten edits. 2. Undo all. 3. Redo all.                                                | The drawing goes back to the start and forward again; the badge "Edited by hand" goes and returns          | `e2e/pattern-editor.spec.ts`                                     | ⬜  | ⬜      |
| TC-UI-550-06 | One edge set to 3 cm                   | High     | Editor open     | 1. Press an edge. 2. Type 3 as its allowance.                                               | Only the cut line of that edge moves                                                                       | -                                                                | ⬜  | ⬜      |
| TC-UI-550-07 | Keyboard only, Arabic layout           | High     | Arabic keyboard | 1. Press the V and A keys. 2. Tab to a node. 3. Arrows, Shift+arrows, Delete, Ctrl+Z.       | The tools change; the node moves 1 mm and 10 mm, goes and comes back                                       | `e2e/pattern-editor.spec.ts`                                     | ⬜  | ⬜      |
| TC-UI-550-08 | Print an edited piece                  | High     | Printer         | 1. Move a node. 2. Export A4 and print at 100%.                                             | The test square is 10 cm; the file name and cover say "(معدّل)"                                            | -                                                                | ⬜  | ⬜      |
| TC-UI-550-09 | Export with a problem                  | High     | Editor open     | 1. Move a side seam node 1 cm and export. 2. Drag a node across the piece and export.       | First: the problems are listed and "export anyway" works. Second: export is refused and the piece is named | `shared/pattern-export` tests                                    | ⬜  | ⬜      |
| TC-UI-550-10 | Dark and light, Arabic and English     | Medium   | Editor open     | 1. Change the look. 2. Change the language.                                                 | The panels mirror, the drawing does not; the look is kept after a reload                                   | `e2e/pattern-editor.spec.ts` (look)                              | ⬜  | ⬜      |
| TC-UI-550-11 | Beside Merna's reference picture       | High     | Her picture     | 1. Compare lines, nodes and labels side by side.                                            | Merna accepts the drawing style                                                                            | -                                                                | ⬜  | ⬜      |
| TC-UI-550-12 | Safari on a Mac or iPad                | High     | Safari          | 1. Open the editor. 2. Drag a node.                                                         | Nodes are visible and move                                                                                 | -                                                                | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

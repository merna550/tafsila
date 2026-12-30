# Test cases — Drawing tools of the pattern editor

| Field        | Value                             |
| ------------ | --------------------------------- |
| Issue        | #552                              |
| SRS          | FR-EDIT-03, FR-EDIT-06            |
| Area         | ui                                |
| Last updated | 2026-12-30 (by the PR of slice A) |

## Test data

Any saved pattern version, opened in the pattern editor. Slice A adds no button: the other cases of the [plan](../../plans/552-drawing-tools.md) (TC-UI-552-01 to 05 and 07 to 10) come with the drawing tools in slices B and C.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                                              | Priority | Preconditions                                 | Steps                                                                                                                 | Expected result                                                                                                        | Automated by                                   | dev | staging |
| ------------ | -------------------------------------------------- | -------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | --- | ------- |
| TC-UI-552-06 | A node snaps to the crossing of two sides          | Medium   | A pattern in the editor                       | Move one piece over another so that two sides cross; with the node tool drag a node of either piece near the crossing | The pink square appears and the node lands exactly on the crossing; when a node of a piece is near too, that node wins | `snap.test.ts`                                 | ⬜  | ⬜      |
| TC-UI-552-11 | A drawing saved before this change opens unchanged | High     | A drawing edited and saved before the release | Open it and export A4; then move one node, wait for "Saved" and reload; restore an old version from the list          | Same pieces and the same sheet as before; the edit is there after the reload; the old version comes back               | `migrate.test.ts`, `pattern-documents.test.ts` | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

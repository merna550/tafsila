# Test cases - Pattern editor on a phone

| Field        | Value                          |
| ------------ | ------------------------------ |
| Issue        | #550                           |
| SRS          | FR-EDIT-03, FR-EDIT-04         |
| Area         | ui                             |
| Last updated | 2026-12-30 (by the PR of #550) |

## Test data

A saved dress, size M. Open its version on a phone and press "فتح في المحرر" ("Open in the editor").

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                            | Priority | Preconditions                     | Steps                                                                                                | Expected result                                                                           | Automated by                                | dev | staging |
| ------------- | -------------------------------- | -------- | --------------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------- | --- | ------- |
| TC-UI-550P-01 | The layout                       | High     | Editor open                       | 1. Look at the screen. 2. Turn the phone.                                                            | Bar with the name and "محفوظ", the pattern, six tools; nothing scrolls sideways           | `e2e/pattern-editor-phone.spec.ts`          | ⬜  | ⬜      |
| TC-UI-550P-02 | Drag a node                      | High     | Editor open                       | 1. Tap "طبقات" and a piece. 2. Tap "نقطة". 3. Drag a node with one finger.                           | The piece fills the screen; the lines follow; the lengths show; the badge ends at "محفوظ" | `e2e/pattern-editor-phone.spec.ts`          | ⬜  | ⬜      |
| TC-UI-550P-03 | Two fingers                      | High     | Editor open                       | 1. Spread two fingers. 2. Move both. 3. Drag one finger beside the pattern.                          | The view zooms, then moves; step 3 moves nothing; the page itself never zooms             | `e2e/pattern-editor-phone.spec.ts`          | ⬜  | ⬜      |
| TC-UI-550P-04 | Undo and redo                    | High     | Case 02                           | 1. Tap undo. 2. Tap redo.                                                                            | The node goes back, then returns                                                          | `e2e/pattern-editor-phone.spec.ts`          | ⬜  | ⬜      |
| TC-UI-550P-05 | More                             | Medium   | Editor open                       | 1. Tap "المزيد". 2. Tap "الشبكة". 3. Tap "الخصائص". 4. Open it again and tap "تصدير…".               | The grid goes and the sheet stays; the numbers open; the export opens                     | `e2e/pattern-editor-phone.spec.ts`          | ⬜  | ⬜      |
| TC-UI-550P-06 | Versions                         | High     | Editor open                       | 1. "المزيد", "نسخ الرسم". 2. Keep one. 3. Restore version 1. 4. Delete one.                          | A sheet from the bottom; the drawing before step 3 is kept; step 4 asks first             | `e2e/pattern-editor-phone.spec.ts`          | ⬜  | ⬜      |
| TC-UI-550P-07 | No internet, then a conflict     | High     | The editor open on a computer too | 1. Switch the network off and move a node. 2. Move a node on the computer. 3. Switch the network on. | The line is above the pattern; after step 3 a sheet asks which drawing to go on with      | `e2e/pattern-editor-phone.spec.ts`          | ⬜  | ⬜      |
| TC-UI-550P-08 | Tools without a piece, measuring | Low      | Nothing chosen                    | 1. Tap "نقطة". 2. Tap "قياس".                                                                        | A notice says to choose a piece; a notice says "Soon"                                     | `e2e/pattern-editor-phone.spec.ts` (step 2) | ⬜  | ⬜      |
| TC-UI-550P-09 | iPhone and iPad (Safari)         | High     | A real device                     | 1. Repeat cases 01 to 07.                                                                            | The same                                                                                  | -                                           | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

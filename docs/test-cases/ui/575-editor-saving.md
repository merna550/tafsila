# Test cases - Saving in the pattern editor

| Field        | Value                          |
| ------------ | ------------------------------ |
| Issue        | #575                           |
| SRS          | FR-EDIT-02, FR-EDIT-04         |
| Area         | ui                             |
| Last updated | 2026-12-29 (by the PR of #575) |

## Test data

A saved dress, size M. Open its version and press "فتح في المحرر" ("Open in the editor"). Use a screen of 1024 px or wider.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                               | Priority | Preconditions               | Steps                                                                                                                       | Expected result                                                                                                | Automated by                         | dev | staging |
| ------------ | ----------------------------------- | -------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------ | --- | ------- |
| TC-UI-575-01 | An edit is saved by itself          | High     | Editor open                 | 1. Move a node. 2. Wait 3 seconds. 3. Reload the page.                                                                      | "Saving…" then "Saved"; after the reload the node is where it was left and the badge "Edited by hand" is there | `e2e/pattern-editor-storage.spec.ts` | ⬜  | ⬜      |
| TC-UI-575-02 | Leave and come back                 | High     | Editor open                 | 1. Move a node. 2. Press the back arrow at once. 3. Open the editor again.                                                  | No question; the edit is there                                                                                 | `e2e/pattern-editor.spec.ts`         | ⬜  | ⬜      |
| TC-UI-575-03 | Keep a version                      | High     | Editor open                 | 1. Move a node. 2. Press "النسخ". 3. Press "حفظ نسخة الآن".                                                                 | A new row "محفوظة يدويًا" with today's date and the Cairo time; the number on the button grows                 | `e2e/pattern-editor-storage.spec.ts` | ⬜  | ⬜      |
| TC-UI-575-04 | Restore the first state and go back | High     | Case 03                     | 1. Restore version 1. 2. Restore the newest version.                                                                        | The first drawing comes back; the edited one was kept and comes back too                                       | `e2e/pattern-editor-storage.spec.ts` | ⬜  | ⬜      |
| TC-UI-575-05 | Delete a version                    | Medium   | Case 03                     | 1. Press "حذف" on a version. 2. Confirm.                                                                                    | It asks first, then the row goes; version 1 has no delete button                                               | `e2e/pattern-editor-storage.spec.ts` | ⬜  | ⬜      |
| TC-UI-575-06 | Two tabs, go on with mine           | High     | The editor open in two tabs | 1. Move a node in tab A and wait for "Saved". 2. Move another node in tab B. 3. Press "إكمال رسمي".                         | Tab B asks; after the answer it is saved, and the drawing of tab A is in the versions                          | `e2e/pattern-editor-storage.spec.ts` | ⬜  | ⬜      |
| TC-UI-575-07 | Two tabs, open the other drawing    | High     | Case 06                     | 1. Move a node in tab A. 2. Press "فتح الرسم الآخر".                                                                        | Tab A shows the drawing of tab B                                                                               | `e2e/pattern-editor-storage.spec.ts` | ⬜  | ⬜      |
| TC-UI-575-08 | No internet                         | High     | Editor open                 | 1. Switch the network off. 2. Move a node. 3. Press the back arrow, stay. 4. Close the tab, stay. 5. Switch the network on. | A line over the canvas says that we try again; both ways out ask; after step 5 it says "Saved"                 | `e2e/pattern-editor-storage.spec.ts` | ⬜  | ⬜      |
| TC-UI-575-09 | Undo after a save                   | High     | Editor open                 | 1. Move a node and wait for "Saved". 2. Ctrl+Z. 3. Wait 3 seconds.                                                          | "Saved", no error                                                                                              | `e2e/pattern-editor-storage.spec.ts` | ⬜  | ⬜      |
| TC-UI-575-10 | Session ended                       | Medium   | Signed out in another tab   | 1. Move a node.                                                                                                             | A line says that the session ended; after signing in in the other tab, "المحاولة الآن" saves                   | -                                    | ⬜  | ⬜      |
| TC-UI-575-11 | Arabic and English, dark and light  | Medium   | Editor open                 | 1. Open the versions and the conflict question in both languages and looks.                                                 | Everything is readable and mirrored                                                                            | -                                    | ⬜  | ⬜      |
| TC-UI-575-12 | Another workshop                    | High     | A second account            | 1. Open the address of the first account's editor.                                                                          | "Not found", never the drawing                                                                                 | API tests of #549                    | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

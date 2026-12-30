# Test cases — SVG import

| Field        | Value                                                                             |
| ------------ | --------------------------------------------------------------------------------- |
| Issue        | #551                                                                              |
| SRS          | FR-EDIT-10                                                                        |
| Area         | ui                                                                                |
| Last updated | 2026-12-30 (reader and editor by id; the cases of the dialog come with its board) |

## Test data

Use the seeded accounts and records from `supabase/seed.sql` (see `docs/backend/seed-data.md`). There is no import screen yet: cases 06 to 11 use the bare page `/en/dev/pattern-import`, which is not in production.

| Name          | Value                                 |
| ------------- | ------------------------------------- |
| User          | `trial@tafsila.test` / `Test1234!`    |
| Hostile files | `apps/web/e2e/support/hostile-svg.ts` |

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                               | Priority | Preconditions                                                                                                          | Steps                                                                                    | Expected result                                                                                                                 | Automated by                                                  | dev | staging |
| ------------ | ----------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | --- | ------- |
| TC-UI-551-01 | Open a drawing by its id            | High     | A stored document without a version, posted through the API ([tutorial](../../backend/tutorials/pattern-documents.md)) | 1. Open `/ar/drawings/<id>/edit`. 2. Move a point. 3. Wait until it is saved. 4. Reload. | The title of the drawing, no "edited by hand" badge, the measurements panel says there are none; after step 4 the edit is there | `e2e/pattern-editor-drawing.spec.ts`                          | ⬜  | ⬜      |
| TC-UI-551-02 | Export a drawing by its id          | High     | Case 01                                                                                                                | 1. Export as SVG.                                                                        | The file name has the version number, the file has the piece                                                                    | `e2e/pattern-editor-drawing.spec.ts`                          | ⬜  | ⬜      |
| TC-UI-551-03 | Another user's document             | High     | An id of another account                                                                                               | 1. Open `/ar/drawings/<id>/edit`.                                                        | An error, nothing of the drawing                                                                                                | the API part in `pattern-documents.test.ts`; the page by hand | ⬜  | ⬜      |
| TC-UI-551-04 | Leave a drawing                     | Medium   | Case 01                                                                                                                | 1. Press the back arrow.                                                                 | The "from a photo or file" card of "New pattern"                                                                                | manual only                                                   | ⬜  | ⬜      |
| TC-UI-551-05 | A version opens as before           | High     | A saved design                                                                                                         | 1. Open the editor from a version.                                                       | The editor as in [550](550-pattern-editor.md)                                                                                   | `e2e/pattern-editor.spec.ts`                                  | ⬜  | ⬜      |
| TC-UI-551-06 | File with every active element      | High     | The bare page                                                                                                          | 1. Open the network panel. 2. Choose the file `EVERY_ACTIVE_ELEMENT`.                    | One piece; no request, no message box, no new element in the page                                                               | `e2e/pattern-import-hostile.spec.ts`                          | ⬜  | ⬜      |
| TC-UI-551-07 | Files that are refused              | High     | The bare page                                                                                                          | 1. Choose each file of `REFUSED`.                                                        | The code in the list; the next good file works                                                                                  | `e2e/pattern-import-hostile.spec.ts`                          | ⬜  | ⬜      |
| TC-UI-551-08 | A worker that never answers         | High     | The bare page                                                                                                          | 1. Import with an endless worker.                                                        | `IMPORT_TIMEOUT` after 10 s; the next file works                                                                                | `e2e/pattern-import-hostile.spec.ts`                          | ⬜  | ⬜      |
| TC-UI-551-09 | True size and our own files         | High     | -                                                                                                                      | 1. Import files in mm, cm, in, pt and px. 2. Import every pattern we export.             | 100 mm stays 100 mm; stitch lines within 0.02 mm                                                                                | tests in `packages/pattern-document/src/import`               | ⬜  | ⬜      |
| TC-UI-551-10 | Hostile files in Firefox and Safari | High     | The bare page in both browsers                                                                                         | 1. Repeat 06 and 07.                                                                     | No request and no script; each file refused                                                                                     | manual only                                                   | ⬜  | ⬜      |
| TC-UI-551-11 | Real files                          | High     | Files from Inkscape, Illustrator and a pattern program                                                                 | 1. Choose each one.                                                                      | Its pieces with their names and right sizes; what is missing is counted                                                         | manual only                                                   | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

# Test cases: client import

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #429                        |
| SRS          | FR-WS-04                    |
| Area         | ui + api                    |
| Last updated | 2026-12-15 (by the #429 PR) |

## Test data

A signed-in workshop account. A CSV saved from Excel as "CSV UTF-8" with the header `الاسم,الهاتف` and Arabic names.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                             | Priority | Preconditions                 | Steps                                              | Expected result                                                              | Automated by                                  | dev | staging |
| ------------ | --------------------------------- | -------- | ----------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------- | --------------------------------------------- | --- | ------- |
| TC-UI-429-01 | Import a CSV with Arabic names    | High     | Excel file saved as CSV UTF-8 | /clients, Import, CSV tab, pick the file, Import N | Names show correctly, toast says how many were added, the list shows them    | `e2e/clients-import.spec.ts`                  | ⬜  | ⬜      |
| TC-UI-429-02 | Duplicates are greyed             | High     | The same file imported before | Pick the same file again                           | Rows say "موجودة بالفعل", cannot be selected, count shows only new rows      | `e2e/clients-import.spec.ts`                  | ⬜  | ⬜      |
| TC-UI-429-03 | Contacts picker on Android Chrome | Medium   | Android phone, Chrome         | Import, Contacts tab, pick contacts                | Chosen contacts listed with numbers, importable                              | `e2e/clients-import.spec.ts` (stubbed picker) | ⬜  | ⬜      |
| TC-UI-429-04 | Desktop shows the fallback        | Medium   | Desktop browser               | Import, Contacts tab                               | Explanation text and a button to the CSV tab                                 | `e2e/clients-import.spec.ts`                  | ⬜  | ⬜      |
| TC-UI-429-05 | Over the plan limit               | High     | Free plan with 8 clients      | Import a file with 3 new clients                   | Message says only 2 more are allowed, import is disabled; nothing is created | `routes/clients-import.test.ts` (API)         | ⬜  | ⬜      |
| TC-UI-429-06 | A 500-row file                    | Low      | File with 500 rows            | Pick the file, import                              | Imports within a few seconds; a 501-row file reads the first 500 and warns   | manual only                                   | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

# Test cases — Selects and tooltips above dialogs

| Field        | Value                             |
| ------------ | --------------------------------- |
| Issue        | #511                              |
| SRS          | Defect fix, no requirement change |
| Area         | ui                                |
| Last updated | 2026-12-27 (by PR #...)           |

## Test data

Use a new account (the e2e signs one up) with an empty stock list.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                                   | Priority | Preconditions               | Steps                                                          | Expected result                                            | Automated by                | dev | staging |
| ------------ | --------------------------------------- | -------- | --------------------------- | -------------------------------------------------------------- | ---------------------------------------------------------- | --------------------------- | --- | ------- |
| TC-UI-511-01 | Select in add-item dialog picks a value | High     | Logged in, stock page empty | 1. Press add item. 2. Open the kind select. 3. Click "Lining". | The list opens above the dialog; the select shows "Lining" | `e2e/dialog-select.spec.ts` | ⬜  | ⬜      |
| TC-UI-511-02 | Layer order                             | High     | None                        | Run the unit tests.                                            | popover sits above modal and below toast                   | `unit/tokens.test.ts`       | ⬜  | ⬜      |
| TC-UI-511-03 | Tooltip inside a dialog is visible      | Medium   | A dialog with a tooltip     | 1. Open the dialog. 2. Hover the tooltip trigger.              | The tooltip text is visible above the dialog               | manual only                 | ⬜  | ⬜      |

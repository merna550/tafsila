# Test cases — Designs in the workshop look

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #504                        |
| SRS          | FR-DES-08                   |
| Area         | ui                          |
| Last updated | 2026-12-27 (by PR for #504) |

## Test data

A fresh account, one saved client, one design. Screenshots: `screenshots/504/` (library and new pattern, ar and en, desktop and 390px, taken with mocked API data).

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                        | Priority | Preconditions   | Steps                                    | Expected result                                                                        | Automated by                              | dev | staging |
| ------------ | ---------------------------- | -------- | --------------- | ---------------------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------- | --- | ------- |
| TC-UI-504-01 | Library in the shell         | High     | A design        | Open My designs from the sidebar         | Shell shown, "My designs" is the current entry, cards in a grid                        | `e2e/designs-list.spec.ts`, `nav.test.ts` | ⬜  | ⬜      |
| TC-UI-504-02 | Search and client filter     | High     | Designs         | Type a title; pick a client              | List narrows; clear filters restores it                                                | `e2e/designs-list.spec.ts`                | ⬜  | ⬜      |
| TC-UI-504-03 | Delete                       | High     | A design        | Delete, cancel, delete, confirm          | Cancel keeps it; confirm removes it                                                    | `e2e/designs-list.spec.ts`                | ⬜  | ⬜      |
| TC-UI-504-04 | First visit                  | Medium   | No designs      | Open My designs                          | Only the empty state's action, no heading actions                                      | `designs-components.test.tsx`             | ⬜  | ⬜      |
| TC-UI-504-05 | New pattern keeps the client | High     | A client        | New pattern from the client profile      | Client chip shown; one click on a type opens the editor with the client                | `e2e/design-picker.spec.ts`               | ⬜  | ⬜      |
| TC-UI-504-06 | Photo card                   | High     | Signed in       | Open New pattern, press the photo card   | The photo step opens                                                                   | `e2e/design-picker.spec.ts`               | ⬜  | ⬜      |
| TC-UI-504-07 | Copy card is disabled        | Medium   | Signed in       | Open New pattern                         | Superseded by #543: "From one of my designs" is live; see `543-editor-start-screen.md` | `start-panels.test.tsx`                   | ⬜  | ⬜      |
| TC-UI-504-08 | Print the cut sheet          | High     | A saved version | Open direct cut, print preview           | No sidebar, the sheet fills the page                                                   | `e2e/direct-cut.spec.ts`                  | ⬜  | ⬜      |
| TC-UI-504-09 | Projector pages              | Medium   | A saved version | Open projector and calibration           | They open and cover the screen; no sidebar problem                                     | `e2e/projector.spec.ts`                   | ⬜  | ⬜      |
| TC-UI-504-10 | Phone 390 px                 | Medium   | Designs         | Open both screens in ar and en at 390 px | No horizontal scroll                                                                   | `e2e/design-picker.spec.ts`               | ⬜  | ⬜      |
| TC-UI-504-11 | Keyboard                     | Medium   | Signed in       | Tab through both screens                 | Visible focus; the order follows the page; targets at least 44 px                      | manual                                    | ⬜  | ⬜      |

# Test cases — The indigo look on the whole app

| Field        | Value                                 |
| ------------ | ------------------------------------- |
| Issue        | #592                                  |
| SRS          | n/a (design system, ADR-407, ADR-592) |
| Area         | ui                                    |
| Last updated | 2026-12-31 (by the #592 PR)           |

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                               | Priority | Steps                                                                                                   | Expected result                                                                                        | Automated by                                             | dev | staging |
| ------------ | ----------------------------------- | -------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------- | --- | ------- |
| TC-UI-592-01 | No teal anywhere                    | High     | Open `/`, the sign-in page, a public request link, a client approval link, orders, a pattern, the admin | Indigo buttons and links on warm grey; no teal                                                         | `scripts/gen-tokens.test.mjs`                            | ⬜  | ⬜      |
| TC-UI-592-02 | Headings in Alexandria              | High     | Same pages, ar and en                                                                                   | Page and card titles in Alexandria, text in IBM Plex Sans Arabic                                       | `scripts/gen-tokens.test.mjs`                            | ⬜  | ⬜      |
| TC-UI-592-03 | Dialogs, drawers and menus match    | High     | Open a dialog, a drawer and a select list on a public page and in the workshop                          | Same colours and fonts as the page                                                                     | visual snapshots                                         | ⬜  | ⬜      |
| TC-UI-592-04 | Cards, tables and secondary buttons | Medium   | Open home, orders, stock                                                                                | White cards with a light edge; secondary buttons white with a light edge; one filled button per screen | `button.test.tsx`, `feedback.test.tsx`, visual snapshots | ⬜  | ⬜      |
| TC-UI-592-05 | Pattern drawings unchanged          | High     | Open a pattern, export a PDF, open the editor (dark and light)                                          | Same lines and colours as before                                                                       | engine snapshots, export tests                           | ⬜  | ⬜      |
| TC-UI-592-06 | 390 px, ar and en                   | High     | Phone width: `/`, sign-in, request page, orders                                                         | No sideways scroll; headings wrap                                                                      | manual only                                              | ⬜  | ⬜      |
| TC-UI-592-07 | Text is readable                    | High     | Run the contrast test                                                                                   | Text 4.5:1, control borders 3:1                                                                        | `scripts/design-tokens-contrast.test.mjs`                | ⬜  | ⬜      |

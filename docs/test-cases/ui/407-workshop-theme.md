# Test cases — Workshop theme (scoped indigo)

| Field        | Value                        |
| ------------ | ---------------------------- |
| Issue        | #407                         |
| SRS          | n/a (design system, ADR-407) |
| Area         | ui                           |
| Last updated | 2026-12-11 (by the #407 PR)  |

Replaced by [592-theme-default.md](592-theme-default.md): the scoped theme became the default of the whole app (#592). Kept as history; do not run cases 01, 02, 05 and 06.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                                | Priority | Steps                                              | Expected result                                                   | Automated by                              | dev | staging |
| ------------ | ------------------------------------ | -------- | -------------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------- | --- | ------- |
| TC-UI-407-01 | Indigo only inside the scope         | High     | Storybook, Theme/Workshop: compare the two panels  | Top panel teal, bottom panel indigo; buttons and link both follow | `scripts/gen-tokens.test.mjs`             | ⬜  | ⬜      |
| TC-UI-407-02 | Existing screens unchanged           | High     | Open `/`, a client page and a pattern page         | Still teal, still IBM Plex; no layout shift                       | existing e2e and snapshots                | ⬜  | ⬜      |
| TC-UI-407-03 | Text is readable in both themes      | High     | Run the contrast test                              | Every text pair 4.5:1, every control border 3:1                   | `scripts/design-tokens-contrast.test.mjs` | ⬜  | ⬜      |
| TC-UI-407-04 | Chalk coral is never text            | Medium   | Search the workshop theme for `text-accent`        | No use; the test bans it                                          | contrast test                             | ⬜  | ⬜      |
| TC-UI-407-05 | Alexandria not fetched outside scope | Medium   | Open `/` with the network tab                      | No request for Alexandria                                         | manual only                               | ⬜  | ⬜      |
| TC-UI-407-06 | RTL and mobile in the story          | Medium   | Storybook toolbar: direction rtl/ltr, width mobile | Both panels mirror and fit 390 px                                 | manual only (baselines pending docker)    | ⬜  | ⬜      |

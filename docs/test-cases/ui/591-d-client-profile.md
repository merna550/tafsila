# Test cases — Client profile fidelity (#591 group D)

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #591                        |
| SRS          | FR-WS-02                    |
| Area         | ui                          |
| Last updated | 2026-12-31 (by PR for #591) |

## Test data

The pro seed user with clients and orders (`docs/backend/seed-data.md`).

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                   | Priority | Preconditions        | Steps                                               | Expected result                                                                       | Automated by                                         | dev | staging |
| ------------- | ----------------------- | -------- | -------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------- | --- | ------- |
| TC-CLI-591-01 | Header actions          | High     | A client             | Open her page; open "More actions"                  | Order, report and pattern links are visible; edit and delete are in the menu and work | `clients-components.test.tsx`, `e2e/clients.spec.ts` | ⬜  | ⬜      |
| TC-CLI-591-02 | Overview matches render | High     | A client with orders | Compare the overview with ClientProfile.desktop.png | Account, patterns, notes cards, measurement tiles and order rows match                | Manual (screenshots)                                 | ⬜  | ⬜      |
| TC-CLI-591-03 | 390 px, ar and en       | Medium   | -                    | Open the profile at 390 px in both languages        | No overflow; header actions wrap under the name                                       | Manual (screenshots)                                 | ⬜  | ⬜      |

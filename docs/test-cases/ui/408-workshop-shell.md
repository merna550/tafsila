# Test cases — Workshop shell

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #408                        |
| SRS          | n/a (frame, ADR-407)        |
| Area         | ui                          |
| Last updated | 2026-12-11 (by the #408 PR) |

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                   | Priority | Steps                               | Expected result                                                            | Automated by             | dev | staging |
| ------------ | ----------------------- | -------- | ----------------------------------- | -------------------------------------------------------------------------- | ------------------------ | --- | ------- |
| TC-UI-408-01 | Sidebar on desktop      | High     | Sign in, open `/clients` at 1280 px | Dark sidebar on the right (Arabic), indigo active entry, no top bar        | `WorkshopShell.test.tsx` | ⬜  | ⬜      |
| TC-UI-408-02 | Mobile bar              | High     | Same at 390 px                      | Brand on top, entries as a scrolling strip, content below, nothing clipped | manual only              | ⬜  | ⬜      |
| TC-UI-408-03 | English mirrors         | High     | Switch language                     | Sidebar moves to the left, labels in English, switch link still works      | manual only              | ⬜  | ⬜      |
| TC-UI-408-04 | Signed out              | High     | Open `/clients` signed out          | Redirected to sign-in                                                      | `guard.spec.ts`          | ⬜  | ⬜      |
| TC-UI-408-05 | Pattern pages unchanged | High     | Open `/designs`                     | Old teal look and top bar                                                  | existing e2e             | ⬜  | ⬜      |
| TC-UI-408-06 | Admin entry             | Medium   | Sign in as admin, then as a user    | Admin entry only for the admin                                             | `WorkshopShell.test.tsx` | ⬜  | ⬜      |
| TC-UI-408-07 | No dead links           | Medium   | Read the sidebar                    | Only Clients, My designs, Settings (and Admin)                             | `WorkshopShell.test.tsx` | ⬜  | ⬜      |

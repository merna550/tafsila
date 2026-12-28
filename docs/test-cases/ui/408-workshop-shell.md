# Test cases — Workshop shell

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #408                        |
| SRS          | n/a (frame, ADR-407)        |
| Area         | ui                          |
| Last updated | 2026-12-11 (by the #408 PR) |

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID              | Title                        | Priority | Steps                               | Expected result                                                                      | Automated by                                                                              | dev                             | staging |
| --------------- | ---------------------------- | -------- | ----------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- | ------------------------------- | ------- |
| TC-UI-408-01    | Sidebar on desktop           | High     | Sign in, open `/clients` at 1280 px | Dark sidebar on the right (Arabic), indigo active entry, no top bar                  | `WorkshopShell.test.tsx`                                                                  | ⬜                              | ⬜      |
| TC-UI-408-02    | Mobile bar                   | High     | Same at 390 px                      | Brand on top, entries as a scrolling strip, content below, nothing clipped           | manual only                                                                               | ⬜                              | ⬜      |
| TC-UI-408-03    | English mirrors              | High     | Switch language                     | Sidebar moves to the left, labels in English, switch link still works                | manual only                                                                               | ⬜                              | ⬜      |
| TC-UI-408-04    | Signed out                   | High     | Open `/clients` signed out          | Redirected to sign-in                                                                | `guard.spec.ts`                                                                           | ⬜                              | ⬜      |
| TC-UI-408-05    | Pattern pages unchanged      | High     | Open `/designs`                     | Old teal look and top bar                                                            | existing e2e                                                                              | ⬜                              | ⬜      |
| TC-UI-408-06    | Admin entry                  | Medium   | Sign in as admin, then as a user    | Admin entry only for the admin                                                       | `WorkshopShell.test.tsx`                                                                  | ⬜                              | ⬜      |
| TC-UI-408-07    | No dead links                | Medium   | Read the sidebar                    | Orders, Clients, My designs, Settings (and Admin); no incoming-requests entry (#534) | `WorkshopShell.test.tsx`                                                                  | ⬜                              | ⬜      |
| TC-SHELL-534-01 | No Requests entry on desktop | High     | Pro owner, 1280 px                  | Read the sidebar                                                                     | No "Requests" entry; Orders is listed                                                     | `e2e/workshop-nav.spec.ts`      | ⬜      | ⬜  |
| TC-SHELL-534-02 | No Requests entry on mobile  | High     | 390 px                              | Read the nav strip                                                                   | Same as desktop                                                                           | `e2e/workshop-nav.spec.ts`      | ⬜      | ⬜  |
| TC-SHELL-534-03 | Badge on Orders              | High     | A pending request                   | Look at the Orders entry; open /orders                                               | Count badge on Orders; banner opens the drawer                                            | `e2e/incoming-requests.spec.ts` | ⬜      | ⬜  |
| TC-SHELL-534-04 | Fade on switching sections   | Medium   | Signed in                           | Click Clients, then Orders                                                           | Content fades in (about 200 ms) each time; detail pages inside a section do not replay it | `e2e/workshop-nav.spec.ts`      | ⬜      | ⬜  |
| TC-SHELL-534-05 | No fade with reduced motion  | Medium   | OS reduced motion on                | Switch sections                                                                      | Content appears at once                                                                   | `e2e/workshop-nav.spec.ts`      | ⬜      | ⬜  |
| TC-SHELL-534-06 | No flash on reload           | Medium   | Signed in                           | Reload any workshop page                                                             | No fade or layout shift on first load                                                     | `WorkshopShell.test.tsx`        | ⬜      | ⬜  |

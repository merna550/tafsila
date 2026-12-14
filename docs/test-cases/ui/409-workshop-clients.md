# Test cases — Workshop clients screens

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #409                        |
| SRS          | FR-MEAS-04                  |
| Area         | ui                          |
| Last updated | 2026-12-11 (by the #409 PR) |

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                           | Priority | Steps                                            | Expected result                                                          | Automated by                  | dev | staging |
| ------------ | ------------------------------- | -------- | ------------------------------------------------ | ------------------------------------------------------------------------ | ----------------------------- | --- | ------- |
| TC-UI-409-01 | List is one table card          | High     | Open `/clients` with 3 clients                   | One card, rows separated by hairlines, no two-column grid                | `clients-components.test.tsx` | ⬜  | ⬜      |
| TC-UI-409-02 | Row opens the profile           | High     | Click a client's name                            | `/clients/<id>` opens                                                    | `clients.spec.ts`             | ⬜  | ⬜      |
| TC-UI-409-03 | New pattern from a row          | High     | Click the new-pattern action on a row            | Pattern flow starts for that client                                      | `designs-list.spec.ts`        | ⬜  | ⬜      |
| TC-UI-409-04 | Search, empty and no results    | High     | Search for a name; search for one that is absent | Filtered list; "no results" with clear-search                            | `clients.spec.ts`             | ⬜  | ⬜      |
| TC-UI-409-05 | Mobile row                      | High     | 390 px width                                     | Name and meta on one line group, new-pattern action wraps below, no clip | manual only                   | ⬜  | ⬜      |
| TC-UI-409-06 | RTL and LTR                     | Medium   | Switch language                                  | Rows mirror; chevron points the right way                                | manual only                   | ⬜  | ⬜      |
| TC-UI-409-07 | Another user's client is a 404  | High     | Open A's client as B                             | "Page not found", inside the workshop frame, no client name              | `m1-exit.spec.ts`             | ⬜  | ⬜      |
| TC-UI-409-08 | Profile and measurements themed | Medium   | Open a profile and a measurement set             | Indigo buttons and links, Alexandria headings, same layout               | manual only                   | ⬜  | ⬜      |

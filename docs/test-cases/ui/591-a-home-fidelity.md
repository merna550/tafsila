# Test cases — Sidebar and Home fidelity (#591 group A)

| Field        | Value                         |
| ------------ | ----------------------------- |
| Issue        | #591 (part A)                 |
| SRS          | FR-WS-10                      |
| Area         | ui                            |
| Last updated | 2026-12-31 (by PR for #591-A) |

## Test data

Any signed-in workshop account with a few orders and payments. Compare with `docs/design/workshop-canvas/renders/Sidebar.desktop.png` and `Home.desktop.png`.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title             | Priority | Preconditions    | Steps                                             | Expected result                                                                                            | Automated by                                                  | dev | staging |
| ------------- | ----------------- | -------- | ---------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- | --- | ------- |
| TC-UI-591A-01 | Logo mark         | High     | Signed in        | Open `/home`, look at the top of the sidebar      | The indigo square shows the smile mark (curve and two orange dots), not an empty square                    | `packages/ui/src/logo.test.tsx`                               | ⬜  | ⬜      |
| TC-UI-591A-02 | Sidebar icons     | Medium   | Signed in        | Look at every sidebar entry, in ar and en         | Each entry has an outline icon before its name; the new-requests badge sits at the end of the Orders entry | `apps/web/src/features/workshop-shell/WorkshopShell.test.tsx` | ⬜  | ⬜      |
| TC-UI-591A-03 | Home cards        | Medium   | Money permission | Look at the four cards                            | Bold numbers; green arrow on a rise; "of which late" is an underlined link to Payments                     | `home-components.test.tsx`                                    | ⬜  | ⬜      |
| TC-UI-591A-04 | Appointments list | Medium   | A visit today    | Look at "Today's appointments" at 1280 and 390 px | One row per visit: client and piece, time, kind tag; no table headers, no card boxes                       | `home-components.test.tsx`                                    | ⬜  | ⬜      |

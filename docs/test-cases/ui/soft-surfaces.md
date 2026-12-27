# Test cases — Soft surfaces

| Field        | Value                |
| ------------ | -------------------- |
| Issue        | #515                 |
| SRS          | NFR-14               |
| Area         | ui                   |
| Last updated | 2026-12-27 (by #515) |

## Test data

Use the seeded accounts from `supabase/seed.sql` (see `docs/backend/seed-data.md`); a workshop account for the indigo screens.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                              | Priority | Preconditions           | Steps                                                      | Expected result                                            | Automated by                            | dev | staging |
| ------------ | ---------------------------------- | -------- | ----------------------- | ---------------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------- | --- | ------- |
| TC-UI-515-01 | Cards and tables have no outline   | High     | Logged in, ar and en    | Open home, orders, stock                                   | No dark outline; soft shadow and light dividers            | `packages/ui/src/soft-surfaces.test.ts` | ⬜  | ⬜      |
| TC-UI-515-02 | Input boundary and focus halo      | High     | Any form                | Tab into an input                                          | 1px visible border; focus ring with a soft halo            | `form-controls.test.tsx`                | ⬜  | ⬜      |
| TC-UI-515-03 | Secondary button is tonal          | Medium   | Any screen              | Look at secondary buttons                                  | Tinted fill, no outline; one primary per screen            | `button.test.tsx`                       | ⬜  | ⬜      |
| TC-UI-515-04 | Badges readable                    | Medium   | Orders list             | Read each badge                                            | Text plus soft fill; the state is the word, not the colour | `feedback.test.tsx`, contrast test      | ⬜  | ⬜      |
| TC-UI-515-05 | Empty select                       | Medium   | Account with no designs | New order, open the design list                            | "No designs yet" text shown instead of an empty list       | `form-controls.test.tsx`                | ⬜  | ⬜      |
| TC-UI-515-06 | Option card selected ring          | Medium   | Design picker           | Choose a card                                              | 1px line tile, ring and check badge on the chosen one      | `option-card.test.tsx`                  | ⬜  | ⬜      |
| TC-UI-515-07 | Hover lift off with reduced motion | Low      | OS reduced motion on    | Hover an interactive card, press a button                  | No movement                                                | `feedback.test.tsx`                     | ⬜  | ⬜      |
| TC-UI-515-08 | 390px no horizontal scroll         | High     | Phone width             | Open home, orders, stock, size charts                      | No sideways scroll                                         | manual only                             | ⬜  | ⬜      |
| TC-UI-515-09 | Both brands look soft              | Medium   | Public and workshop     | Compare a public screen (teal) and a workshop one (indigo) | Both use the same soft surfaces                            | `workshop-theme` visual snapshots       | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

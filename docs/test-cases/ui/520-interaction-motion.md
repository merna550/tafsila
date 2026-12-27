# Test cases — Press, hover lift and sliding indicator

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #520                        |
| SRS          | NFR-14                      |
| Area         | ui                          |
| Last updated | 2026-12-27 (by PR for #520) |

## Test data

Use the seeded accounts and records from `supabase/seed.sql` (see `docs/backend/seed-data.md`).

| Name | Value                                               |
| ---- | --------------------------------------------------- |
| User | `trial@tafsila.test` / `Test1234!` (3 free credits) |

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                                     | Priority | Preconditions        | Steps                                                         | Expected result                                        | Automated by                   | dev | staging |
| ------------ | ----------------------------------------- | -------- | -------------------- | ------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------ | --- | ------- |
| TC-UI-520-01 | Press on option cards and tabs            | Medium   | Any page with them   | 1. Hold the mouse down on a card or tab                       | It shrinks slightly and returns on release             | `motion-interactions.test.tsx` | ⬜  | ⬜      |
| TC-UI-520-02 | Hover lift on order and start cards       | Medium   | Desktop, orders page | 1. Hover a card                                               | It rises 3px and the shadow deepens, no scroll appears | `e2e/interactions.spec.ts`     | ⬜  | ⬜      |
| TC-UI-520-03 | Sidebar hover and active item             | Medium   | Workshop pages       | 1. Hover an item 2. Open another page                         | Soft tint on hover; the active item is solid           | manual only                    | ⬜  | ⬜      |
| TC-UI-520-04 | Tabs indicator slides, Arabic and English | High     | A page with tabs     | 1. Click another tab 2. Press an arrow key 3. Switch language | The line slides under the chosen tab, mirrored in RTL  | `e2e/interactions.spec.ts`     | ⬜  | ⬜      |
| TC-UI-520-05 | Reduce motion on                          | High     | OS reduce motion on  | 1. Hover and press cards 2. Click tabs                        | Nothing moves; the indicator jumps                     | `e2e/interactions.spec.ts`     | ⬜  | ⬜      |
| TC-UI-520-06 | Phone width                               | Medium   | 390px wide           | 1. Tap cards                                                  | No horizontal scroll, no jump (no lift on touch)       | manual only                    | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

# Test cases — UI audit small fixes

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #512                        |
| SRS          | Defect fixes (M10 UI audit) |
| Area         | ui                          |
| Last updated | 2026-12-27 (by PR for #512) |

## Test data

Use the seeded accounts and records from `supabase/seed.sql` (see `docs/backend/seed-data.md`).

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                                 | Priority | Preconditions                 | Steps                                                                        | Expected result                                                        | Automated by                                | dev | staging |
| ------------ | ------------------------------------- | -------- | ----------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------- | --- | ------- |
| TC-UI-512-01 | Side panel is right-aligned in Arabic | Medium   | Open a pattern page in Arabic | 1. Look at the tabs row of the side panel                                    | Tabs and content start on the right                                    | `PatternSidePanel.test.tsx`                 | ⬜  | ⬜      |
| TC-UI-512-02 | Add specialty: empty and duplicate    | Medium   | Profile page                  | 1. Open About 2. Leave the field empty 3. Type a chosen specialty, press Add | Button is off when empty; duplicate keeps the text and shows a message | `profile-form.test.ts` (`specialtyProblem`) | ⬜  | ⬜      |
| TC-UI-512-03 | Measurement group chevron             | Medium   | Measurements form             | 1. Look at open and folded groups 2. Enter a bad value in a group            | Chevron always shown; a group with a problem stays open and says why   | `measurement-components.test.tsx`           | ⬜  | ⬜      |
| TC-UI-512-04 | Project the layout reason visible     | Medium   | Fabric result with no layout  | 1. Look under the disabled button on a touch screen                          | The reason is printed under the button                                 | `fabric-calc.test.tsx`                      | ⬜  | ⬜      |
| TC-UI-512-05 | Lining with buttons or full circle    | High     | Design options                | 1. Turn lining on 2. Open closure and skirt options                          | Buttons and full-circle skirt are refused with a reason; no data error | `spec-options.test.ts`                      | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

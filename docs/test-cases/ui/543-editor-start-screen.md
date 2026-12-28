# Test cases — New pattern start screen

| Field        | Value                |
| ------------ | -------------------- |
| Issue        | #543                 |
| SRS          | FR-DES-08            |
| Area         | ui                   |
| Last updated | 2026-12-28 (by #543) |

## Test data

Use the seeded accounts and records from `supabase/seed.sql` (see `docs/backend/seed-data.md`).

| Name | Value                                               |
| ---- | --------------------------------------------------- |
| User | `trial@tafsila.test` / `Test1234!` (3 free credits) |

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                     | Priority | Preconditions | Steps                                                        | Expected result                                                         | Automated by                                     | dev | staging |
| ------------ | ------------------------- | -------- | ------------- | ------------------------------------------------------------ | ----------------------------------------------------------------------- | ------------------------------------------------ | --- | ------- |
| TC-UI-543-01 | Three cards, scratch off  | High     | Signed in     | Open `/designs/new`                                          | Three cards; "from scratch" disabled with visible "Soon" and its reason | `start-panels.test.tsx`, `design-picker.spec.ts` | ⬜  | ⬜      |
| TC-UI-543-02 | Switch cards              | High     | Has designs   | Click a card; use arrow keys                                 | Panel changes; `?mode=` in the address; arrows move between live cards  | manual only                                      | ⬜  | ⬜      |
| TC-UI-543-03 | Engine picker still works | High     | Client exists | Open `/designs/new?clientId=<id>`, pick a dress              | Design created, editor opens, client kept                               | `design-picker.spec.ts`                          | ⬜  | ⬜      |
| TC-UI-543-04 | Photo path                | High     | Signed in     | Choose "Choose photos"                                       | Lands on `/designs/new/photos`; analysis flow works                     | `upload-design.spec.ts`                          | ⬜  | ⬜      |
| TC-UI-543-05 | Library search and open   | Medium   | Has designs   | Type in the search, open a design                            | List narrows; opening goes to `/designs/<id>`                           | `start-panels.test.tsx`                          | ⬜  | ⬜      |
| TC-UI-543-06 | Disabled formats visible  | Medium   | Signed in     | Open the file card                                           | PDF, DXF, SVG, tracing shown disabled with "Soon"                       | `start-panels.test.tsx`                          | ⬜  | ⬜      |
| TC-UI-543-07 | Phone width               | Medium   | Signed in     | Open at 390px                                                | No horizontal scroll                                                    | `design-picker.spec.ts`                          | ⬜  | ⬜      |
| TC-UI-543-08 | Reduced motion            | Low      | OS setting on | Switch cards                                                 | No entrance animation                                                   | manual only                                      | ⬜  | ⬜      |
| TC-UI-543-09 | Old links land here       | Medium   | Signed in     | "New pattern" from list, client profile, order pattern field | New screen opens                                                        | manual only                                      | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

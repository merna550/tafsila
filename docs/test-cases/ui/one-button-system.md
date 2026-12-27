# Test cases — One button system

| Field        | Value                |
| ------------ | -------------------- |
| Issue        | #516                 |
| SRS          | NFR-14               |
| Area         | ui                   |
| Last updated | 2026-12-27 (by #516) |

## Test data

Use the seeded accounts from `supabase/seed.sql` (see `docs/backend/seed-data.md`); a workshop account with a client and a saved pattern.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                 | Priority | Preconditions                | Steps                                                         | Expected result                                                                  | Automated by                    | dev | staging |
| ------------ | --------------------- | -------- | ---------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------- | --- | ------- |
| TC-UI-516-01 | Versions page buttons | High     | A pattern with two versions  | Open the version history; tick two versions                   | One filled primary (Compare); Open and Back are tonal; all 44px; same in ar/en   | `ButtonLink` unit tests, manual | ⬜  | ⬜      |
| TC-UI-516-02 | Measurements save bar | High     | A client with measurements   | Open the measurements form                                    | Back link tonal and standard size; Save is the one primary                       | manual only                     | ⬜  | ⬜      |
| TC-UI-516-03 | Measure-point selects | High     | A pattern open in the viewer | Turn on Measure; open "From" with the keyboard; pick; pick To | Readout equals the two-tap result; list opens and reads in Arabic, RTL           | `e2e/pattern-viewer-measure`    | ⬜  | ⬜      |
| TC-UI-516-04 | Admin fabrics         | Medium   | Admin account                | Open fabrics; open one; press Delete                          | New-fabric link is primary; Delete is tonal and opens a confirm with red confirm | manual only                     | ⬜  | ⬜      |
| TC-UI-516-05 | 404 page              | Low      | Any                          | Open an unknown address in ar and en                          | One primary "home" button, standard size                                         | manual only                     | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

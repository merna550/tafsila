# Test cases — Fit corrections (API)

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #445                        |
| SRS          | FR-WS-21, FR-WS-22          |
| Area         | api                         |
| Last updated | 2026-12-17 (by PR for #445) |

## Test data

An order with a linked design and version (seed order of the pro workshop or one built by the test), and a client.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                                  | Priority | Preconditions            | Steps                                                      | Expected result                                                                   | Automated by                                                                         | dev | staging |
| ------------- | -------------------------------------- | -------- | ------------------------ | ---------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | --- | ------- |
| TC-FIT-445-01 | Apply makes one set and one version    | High     | Order with a pattern     | PUT corrections, POST apply                                | One new set and version; measurements are the old ones plus the deltas            | `routes/fit-corrections.test.ts`                                                     | ⬜  | ⬜      |
| TC-FIT-445-02 | No pattern: notes only                 | High     | Order without a pattern  | PUT corrections, POST apply                                | 409 `FIT_NO_PATTERN`, corrections kept, no set                                    | `routes/fit-corrections.test.ts`                                                     | ⬜  | ⬜      |
| TC-FIT-445-03 | Refused pattern saves nothing          | High     | Order with a pattern     | PUT upperArm +20 cm, POST apply                            | 422 `PATTERN_INVALID`, no new set or version, corrections still pending           | `routes/fit-corrections.test.ts`                                                     | ⬜  | ⬜      |
| TC-FIT-445-04 | Hint after three same-direction orders | High     | Client with three orders | Correct waist in 3 orders (2 then 3), GET correction-hints | No hint after two; a waist hint after three; none if the third went the other way | `routes/fit-corrections.test.ts`, `domain/fit-corrections.test.ts`                   | ⬜  | ⬜      |
| TC-FIT-445-05 | Fitting photo front and back           | Medium   | An order                 | POST fit-photos, upload, GET, DELETE                       | Stored under `<owner>/<order>/fit/`, listed with a 5 minute URL, removed          | `routes/fit-photos.test.ts`                                                          | ⬜  | ⬜      |
| TC-FIT-445-06 | Another workshop gets 404              | High     | Two accounts             | Call every route with the other account                    | 404                                                                               | `routes/fit-corrections.test.ts`, `supabase/tests/database/fit-corrections.test.sql` | ⬜  | ⬜      |

# Test cases - Workshop profile API

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #431                        |
| SRS          | FR-WS-16, FR-WS-18          |
| Area         | api                         |
| Last updated | 2026-12-16 (by PR for #431) |

## Test data

Seed accounts from `supabase/seed.sql` (see `docs/backend/seed-data.md`): `pro@tafsila.test` has the profile `pro-workshop` (link on, 1 delivered Kaftan delivered a day before its due date, 5 clients); `hobby@tafsila.test` has none.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                                | Priority | Preconditions  | Steps                                                      | Expected result                                                       | Automated by                                                           | dev | staging |
| ------------- | ------------------------------------ | -------- | -------------- | ---------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------- | --- | ------- |
| TC-WSP-431-01 | Profile is created on first read     | High     | `hobby@`       | GET /workshop/profile twice                                | 200 both times, same `workshop-xxxxxxxx` slug, name from the account  | `routes/workshop-profile.test.ts`                                      | ⬜  | ⬜      |
| TC-WSP-431-02 | Slug rules                           | High     | `pro@`         | PUT slug `admin`, `ab`, another workshop's slug            | 422 `WORKSHOP_SLUG_INVALID` twice, 409 `WORKSHOP_SLUG_TAKEN`          | `routes/workshop-profile.test.ts`, `workshop-profiles.test.sql`        | ⬜  | ⬜      |
| TC-WSP-431-03 | Slug locks after the link was on     | Medium   | `pro@`         | Turn the link on, off, then change the slug                | 409 `WORKSHOP_SLUG_LOCKED`; the same slug and other fields still save | `routes/workshop-profile.test.ts`, `workshop-profiles.test.sql`        | ⬜  | ⬜      |
| TC-WSP-431-04 | Stats match the seed                 | High     | `pro@`         | GET /workshop/profile/stats                                | 1 delivered, 100 on time, 5 clients                                   | `workshop-profiles.test.sql` (computation)                             | ⬜  | ⬜      |
| TC-WSP-431-05 | Public card hides private data       | High     | `pro@` link on | GET /public/workshops/pro-workshop without a token         | 200; no phone, address, hourly rate or client names in the body       | `routes/workshop-profile.test.ts`, `workshop-profile.test.ts` (schema) | ⬜  | ⬜      |
| TC-WSP-431-06 | Public card 404 when the link is off | High     | link off       | GET the slug of a workshop with `requestLinkEnabled` false | 404 `NOT_FOUND`                                                       | `routes/workshop-profile.test.ts`, `workshop-profiles.test.sql`        | ⬜  | ⬜      |
| TC-WSP-431-07 | Public rate limit                    | Medium   | none           | 31 GETs in a minute from one address                       | The 31st is 429 `RATE_LIMITED`; another address is still 200          | `routes/workshop-profile.test.ts`                                      | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

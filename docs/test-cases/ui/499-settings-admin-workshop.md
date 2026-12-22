# Test cases — Settings and admin in the workshop look

| Field        | Value                   |
| ------------ | ----------------------- |
| Issue        | #499                    |
| SRS          | FR-WS, FR-ADM-02        |
| Area         | ui                      |
| Last updated | 2026-12-22 (by PR #499) |

## Test data

Seeded accounts (`supabase/seed.sql`, see `docs/backend/seed-data.md`): `admin@tafsila.test` (admin), `trial@tafsila.test` (normal user), password `Test1234!`.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID                 | Title                              | Priority | Preconditions | Steps                                        | Expected result                                                | Automated by                   | dev | staging |
| ------------------ | ---------------------------------- | -------- | ------------- | -------------------------------------------- | -------------------------------------------------------------- | ------------------------------ | --- | ------- |
| TC-SETTINGS-499-01 | Settings inside the workshop shell | High     | Signed in     | 1. Open /settings                            | Sidebar shown, Settings item active, no old top bar            | `e2e/settings.spec.ts`         | ⬜  | ⬜      |
| TC-SETTINGS-499-02 | Save the name                      | High     | Signed in     | 1. Change the name 2. Save                   | Saved message; the name survives a reload                      | `e2e/settings.spec.ts`         | ⬜  | ⬜      |
| TC-SETTINGS-499-03 | Language ar/en                     | High     | Signed in     | 1. Switch language                           | Page flips direction (RTL/LTR) and stays in the shell          | `e2e/settings.spec.ts`         | ⬜  | ⬜      |
| TC-SETTINGS-499-04 | Delete account card                | High     | Signed in     | 1. Open the red card 2. Type the word        | Danger border; delete needs the exact word                     | `e2e/settings.spec.ts`         | ⬜  | ⬜      |
| TC-SETTINGS-499-05 | Plan note and workshop link        | Medium   | Signed in     | 1. Read the notes 2. Click the workshop link | Free-for-now note; link opens /profile; inches disabled "soon" | `settings-components.test.tsx` | ⬜  | ⬜      |
| TC-ADMIN-499-01    | Admin tabs                         | High     | Admin         | 1. Open /admin/users 2. Click each tab       | Users, size chart, fabric rules open; current tab marked       | `e2e/admin.spec.ts`            | ⬜  | ⬜      |
| TC-ADMIN-499-02    | Users filters                      | High     | Admin         | 1. Search "pro@tafsila" 2. Press a filter    | One row; the filter is pressed                                 | `e2e/admin.spec.ts`            | ⬜  | ⬜      |
| TC-ADMIN-499-03    | Phone-width table                  | Medium   | Admin, 390px  | 1. Open users on a phone                     | The table scrolls sideways, the page does not                  | manual only                    | ⬜  | ⬜      |
| TC-ADMIN-499-04    | Non-admin gets 404                 | High     | Normal user   | 1. Open /admin/users                         | 404 page, no admin data                                        | `e2e/admin.spec.ts`            | ⬜  | ⬜      |
| TC-ADMIN-499-05    | Admin entry only for admins        | Medium   | Both roles    | 1. Look at the sidebar account group         | Admin entry only for the admin                                 | `WorkshopShell.test.tsx`       | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

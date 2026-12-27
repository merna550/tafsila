# Test cases — One button system, part 2 (chips, row menu, guard)

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #519                        |
| SRS          | NFR-14                      |
| Area         | ui                          |
| Last updated | 2026-12-27 (by PR for #519) |

## Test data

A workshop account with a stock item, an admin account with fabrics and rules, and a client with an order.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                            | Priority | Preconditions    | Steps                                                                             | Expected result                                                                                             | Automated by                                     | dev | staging |
| ------------ | -------------------------------- | -------- | ---------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | --- | ------- |
| TC-UI-519-01 | Stock row: one button and a menu | High     | One stock item   | Open stock; Tab to the three dots, Enter, End, Enter; repeat in Arabic            | A row shows "Purchase" and a three-dots button; the menu lists Use, Adjust, Hide (red); Hide hides the item | `e2e/stock.spec.ts`, `stock-components.test.tsx` | ⬜  | ⬜      |
| TC-UI-519-02 | Fabrics and rules: edit, delete  | High     | Admin, a fabric  | Open the menu of a fabric and of a rule, choose Delete                            | The confirm dialog opens; nothing is deleted before confirming                                              | `e2e/admin-fabrics.spec.ts`                      | ⬜  | ⬜      |
| TC-UI-519-03 | Chips                            | High     | Any              | Reports period presets, size picker, WhatsApp kinds, workshop About specialties   | Each pill toggles; the chosen one is the soft blue pill; a disabled pill is dimmed and cannot be pressed    | `e2e/reports.spec.ts`, `measurements.spec.ts`    | ⬜  | ⬜      |
| TC-UI-519-04 | Button looks per screen          | Medium   | Any              | Count the different button looks on home, orders, stock, size charts              | At most four, one primary                                                                                   | manual only                                      | ⬜  | ⬜      |
| TC-UI-519-05 | The guard                        | High     | A checkout       | Add `<button className="x" />` to a web component and run `pnpm lint`             | Lint fails with "Hand-styled button"                                                                        | `scripts/button-guard.test.mjs`                  | ⬜  | ⬜      |
| TC-UI-519-06 | Phone width                      | High     | 390 px wide      | Open stock and admin fabrics                                                      | No sideways scroll; the menu opens inside the screen                                                        | `e2e/stock.spec.ts` (stock), manual (fabrics)    | ⬜  | ⬜      |
| TC-UI-519-07 | Photo tiles                      | Medium   | Any photo screen | Upload, remove a photo, add a photo on the fitting, request and portfolio screens | The round remove badge and the dashed add tile look the same everywhere                                     | existing photo e2e specs                         | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

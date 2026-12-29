# Test cases — Shared table

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #560                        |
| SRS          | FR-WS-02, FR-WS-05          |
| Area         | ui                          |
| Last updated | 2026-12-28 (by PR for #560) |

## Test data

A fresh account with a few clients, orders, stock items and payments. Cases 01-16 apply once the screen is migrated (PRs 2-7 of #560); the component itself is covered by unit tests and Storybook interactions from PR 1. Screenshots: `screenshots/560/`.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                                 | Priority | Preconditions            | Steps                                            | Expected result                                                            | Automated by                                                    | dev | staging |
| ------------ | ------------------------------------- | -------- | ------------------------ | ------------------------------------------------ | -------------------------------------------------------------------------- | --------------------------------------------------------------- | --- | ------- |
| TC-UI-560-01 | Clients list, Arabic                  | High     | Signed in, 3+ clients    | 1. Open Clients                                  | One white box, light header band, hairline rows, round avatars             | `e2e/data-table.spec.ts`                                        | ⬜  | ⬜      |
| TC-UI-560-02 | Clients list, English                 | Medium   | Same, language English   | 1. Open Clients                                  | Same look, left to right                                                   | `e2e/clients-list.spec.ts`                                      | ⬜  | ⬜      |
| TC-UI-560-03 | Phone cards                           | High     | 390 px wide              | 1. Open Clients and Stock                        | Each row is a card with every field of the table; nothing scrolls sideways | `e2e/data-table.spec.ts`                                        | ⬜  | ⬜      |
| TC-UI-560-04 | Compact density kept                  | Medium   | Any list                 | 1. Choose compact 2. Reload 3. Open another list | Rows are shorter, sub-line hidden, on every table                          | `e2e/data-table.spec.ts` (clients)                              | ⬜  | ⬜      |
| TC-UI-560-05 | Page 2, then a search                 | Medium   | 21+ clients              | 1. Go to page 2 2. Type in search                | Footer reads "21-24 of 24"; a search returns to page 1                     | `e2e/data-table.spec.ts`                                        | ⬜  | ⬜      |
| TC-UI-560-06 | Sort stock and orders                 | High     | Several rows             | 1. Click a sortable header three times           | Ascending, descending, original order; the arrow follows                   | `e2e/data-table.spec.ts` (stock, orders list)                   | ⬜  | ⬜      |
| TC-UI-560-07 | Stock actions menu                    | Medium   | A stock item             | 1. Open the row menu with Enter 2. Press Escape  | Menu opens; focus returns to the button                                    | `e2e/stock.spec.ts`                                             | ⬜  | ⬜      |
| TC-UI-560-08 | Movements and balances                | Medium   | Payments exist           | 1. Open Payments                                 | Movements and outstanding balances use the same table                      | `e2e/data-table.spec.ts` (payments)                             | ⬜  | ⬜      |
| TC-UI-560-09 | Admin users, fabrics, rules           | Medium   | Admin account            | 1. Open each list                                | Same look; actions unchanged                                               | `e2e/data-table.spec.ts` (admin lists)                          | ⬜  | ⬜      |
| TC-UI-560-10 | Size grids                            | High     | A size chart             | 1. Edit a cell, press Tab through the grid       | Focus moves cell to cell and never drops while typing                      | `e2e/size-charts.spec.ts`, `e2e/data-table.spec.ts` (size grid) | ⬜  | ⬜      |
| TC-UI-560-11 | Printed statement                     | High     | 60 orders in a statement | 1. Print preview                                 | The header repeats on every page; 60 rows                                  | `e2e/reports-print.spec.ts`                                     | ⬜  | ⬜      |
| TC-UI-560-12 | Import: select all                    | Medium   | Import with greyed rows  | 1. Tick the header checkbox                      | Greyed rows stay unticked; header is mixed when only some are chosen       | `table.test.tsx` (component)                                    | ⬜  | ⬜      |
| TC-UI-560-13 | Screen reader                         | High     | A screen reader          | 1. Read a table 2. Sort 3. Select a row          | Headers, sort state and the selected count are announced                   | manual only                                                     | ⬜  | ⬜      |
| TC-UI-560-14 | Keyboard only                         | High     | Any table                | 1. Tab through headers, checkboxes and menus     | Everything is reachable; focus ring visible                                | `packages/ui/e2e/interactions.spec.ts` (component)              | ⬜  | ⬜      |
| TC-UI-560-15 | Reduced motion                        | Low      | OS setting on            | 1. Select a row                                  | The bulk bar appears without animation                                     | `packages/ui/e2e/interactions.spec.ts` (component)              | ⬜  | ⬜      |
| TC-UI-560-16 | Payment history with a voided payment | Medium   | A voided payment         | 1. Open the order                                | The voided row is marked and its reason shown as a note                    | `e2e/payments.spec.ts`                                          | ⬜  | ⬜      |

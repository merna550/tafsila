# Test cases - Profile and portfolio screens

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #439                        |
| SRS          | FR-WS-16, FR-WS-17          |
| Area         | ui, api                     |
| Last updated | 2026-12-17 (by PR for #439) |

## Test data

A fresh account (the e2e creates a client and an order). Screenshots: `screenshots/439/`.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                        | Priority | Preconditions         | Steps                                                         | Expected result                                                                     | Automated by                                       | dev | staging |
| ------------- | ---------------------------- | -------- | --------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------------------- | -------------------------------------------------- | --- | ------- |
| TC-PRF-439-01 | Profile saves and reloads    | High     | Signed in             | Edit bio, price range, add a specialty, Save, reload          | The values are still there; the Save button is disabled again                       | `e2e/profile-portfolio.spec.ts`                    | ⬜  | ⬜      |
| TC-PRF-439-02 | Stats are computed           | High     | Delivered orders      | Open `/profile`                                               | The card shows the API values with "computed, not editable"                         | component test                                     | ⬜  | ⬜      |
| TC-PRF-439-03 | Pick from a delivered order  | High     | Delivered order photo | Add photos, tick a photo and the confirmation, Add            | The add button waits for the confirmation; the photo shows in the grid after reload | `e2e/profile-portfolio.spec.ts`                    | ⬜  | ⬜      |
| TC-PRF-439-04 | Upload from the device       | High     | Signed in             | Add photos, upload a file, tick it and the confirmation, Add  | The uploaded photo is in the grid                                                   | manual                                             | ⬜  | ⬜      |
| TC-PRF-439-05 | Limit of 24                  | Medium   | 24 items              | Open the dialog                                               | The add buttons are disabled; the API answers 409 `PORTFOLIO_LIMIT`                 | `packages/api/src/routes/portfolio.test.ts`, pgTAP | ⬜  | ⬜      |
| TC-PRF-439-06 | No client data in the public | High     | Link on, an item      | GET `/api/public/workshops/{slug}`                            | Each item has only `id`, `url`, `caption`; no order id or client name               | `packages/api/src/routes/portfolio.test.ts`        | ⬜  | ⬜      |
| TC-PRF-439-07 | Another workshop's data      | High     | Two accounts          | Add or remove with the other account's order or item id       | 404 or 400; pgTAP shows B reads nothing of A                                        | route test, `supabase/tests/database`              | ⬜  | ⬜      |
| TC-PRF-439-08 | Link switch hidden when off  | Medium   | Flag off              | Open `/profile` with `REQUEST_LINK_PUBLIC_ENABLED=false`      | The request link block is not shown                                                 | manual                                             | ⬜  | ⬜      |
| TC-PRF-439-09 | Reorder and remove           | Medium   | 2+ items              | Move a photo later, remove another                            | The grid follows; reload keeps the order                                            | route test                                         | ⬜  | ⬜      |
| TC-PRF-439-10 | Arabic RTL and mobile layout | Medium   | Items                 | Open profile, grid and dialog in ar and en at 1280 and 390 px | Matches the board structure; no horizontal scroll                                   | manual (screenshots)                               | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

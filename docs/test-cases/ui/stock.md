# Test cases — Fabric stock screen and use on an order

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #440                        |
| SRS          | FR-WS-25                    |
| Area         | ui                          |
| Last updated | 2026-12-16 (by PR for #440) |

## Test data

A fresh account (the e2e creates a client, an order and the items). Screenshots: `screenshots/440/`.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                         | Priority | Preconditions           | Steps                                                                                        | Expected result                                                                          | Automated by                            | dev | staging |
| ------------- | ----------------------------- | -------- | ----------------------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------- | --- | ------- |
| TC-STK-440-01 | Add an item and buy stock     | High     | Signed in               | Open Fabric stock, add "Satin / Navy" in metres with a low level, then log a purchase of 5 m | The row shows 5.0 m; the heading counts the item                                         | `e2e/stock.spec.ts`                     | ⬜  | ⬜      |
| TC-STK-440-02 | Use more than held            | High     | Item with 5 m           | Use 6 m on an order                                                                          | The dialog stays open and says the item holds less than asked; the quantity is unchanged | `e2e/stock.spec.ts`                     | ⬜  | ⬜      |
| TC-STK-440-03 | Use on an order               | High     | Item, an order          | Use 2 m on the order from the row; open the order page                                       | The row shows 3.0 m; the order's "Fabric from stock" card lists the item with 2.0 m      | `e2e/stock.spec.ts`                     | ⬜  | ⬜      |
| TC-STK-440-04 | Adjust needs a reason         | High     | Item with stock         | Adjust by -1 with no reason, then with a reason                                              | Refused with "This field is required"; then the quantity drops by 1 m                    | `e2e/stock.spec.ts`, unit test          | ⬜  | ⬜      |
| TC-STK-440-05 | Low-stock banner              | High     | Item with a low level   | Take the quantity to the low level or below                                                  | The amber banner names the item; its remaining shows in red                              | component test, `e2e/stock.spec.ts`     | ⬜  | ⬜      |
| TC-STK-440-06 | Kind tabs and search          | Medium   | Items of 2 kinds        | Open the Linings tab, then type a colour in the search                                       | Only matching items are shown; "No items found" for nonsense                             | manual                                  | ⬜  | ⬜      |
| TC-STK-440-07 | No money permission           | Medium   | Account without `money` | Open the screen                                                                              | The heading has no "stock worth"; costs show a dash                                      | component test                          | ⬜  | ⬜      |
| TC-STK-440-08 | Arabic RTL and mobile layout  | Medium   | Items                   | Open the list, banner and dialogs in ar and en at 1280 and 390 px                            | Matches the board; cards under 640 px; no horizontal page scroll                         | manual (screenshots)                    | ⬜  | ⬜      |
| TC-STK-440-09 | Order page without stock uses | Medium   | An order                | Open an order that used nothing                                                              | The card says nothing was used yet and offers "Use from stock"                           | component test                          | ⬜  | ⬜      |
| TC-STK-440-10 | Another workshop's order      | High     | Two accounts            | `GET /api/orders/{id}/stock-uses` as the other account                                       | 404                                                                                      | `packages/api/src/routes/stock.test.ts` | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

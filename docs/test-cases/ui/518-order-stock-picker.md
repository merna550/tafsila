# Test cases — Pick fabric and lining from stock in the order form

| Field        | Value                        |
| ------------ | ---------------------------- |
| Issue        | #518                         |
| SRS          | FR-WS-05, FR-WS-23, FR-WS-25 |
| Area         | ui                           |
| Last updated | 2026-12-27 (by PR for #518)  |

## Test data

The seeded pro workshop has black crepe, satin lining and zips in stock (`docs/backend/seed-data.md`); a fresh account has an empty stock.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                              | Priority | Preconditions                                      | Steps                                                 | Expected result                                                                                                      | Automated by                                               | dev | staging |
| ------------ | ---------------------------------- | -------- | -------------------------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | --- | ------- |
| TC-UI-518-01 | Pick a fabric                      | High     | One fabric in stock                                | New order, open the fabric field, pick the item       | The field shows "Name · Colour", a "From stock" line shows what is left; the order saves and its page shows the text | `e2e/order-stock-picker.spec.ts`                           | ⬜  | ⬜      |
| TC-UI-518-02 | Pick a lining                      | High     | A fabric and a lining in stock                     | Open the lining field                                 | Only linings are listed                                                                                              | manual only                                                | ⬜  | ⬜      |
| TC-UI-518-03 | Filter by colour                   | Medium   | "Satin · Navy" in stock                            | Type "nav"                                            | The list shows Satin · Navy                                                                                          | `picker-options.test.ts`, `e2e/order-stock-picker.spec.ts` | ⬜  | ⬜      |
| TC-UI-518-04 | Empty stock, add and select        | High     | Empty stock                                        | Open the field, "Add to stock", fill the dialog, save | The dialog closes, the new item is selected, client and title are still filled, the order is not submitted early     | `e2e/order-stock-picker.spec.ts`                           | ⬜  | ⬜      |
| TC-UI-518-05 | Nothing matches, add with the name | Medium   | Some stock                                         | Type a name that matches nothing                      | The only row is "Add «name» to stock"; the dialog opens with the name filled                                         | manual only                                                | ⬜  | ⬜      |
| TC-UI-518-06 | Cancel the add dialog              | Medium   | Empty stock                                        | Open the add dialog, cancel                           | The field and the form are unchanged                                                                                 | manual only                                                | ⬜  | ⬜      |
| TC-UI-518-07 | Free text                          | High     | Any                                                | Type "Plain cotton" and save                          | Saved as today; the order page shows it                                                                              | `e2e/order-stock-picker.spec.ts`                           | ⬜  | ⬜      |
| TC-UI-518-08 | Edit an older text-only order      | Medium   | An order saved before this change                  | Edit it                                               | The text shows, no "From stock" line, saving works                                                                   | manual only                                                | ⬜  | ⬜      |
| TC-UI-518-09 | Change the text after a pick       | High     | A picked fabric                                    | Edit the text                                         | The "From stock" line disappears; after saving the order has no link                                                 | `e2e/order-stock-picker.spec.ts`                           | ⬜  | ⬜      |
| TC-UI-518-10 | Item with nothing left             | Medium   | A new item (0 left)                                | Open the field                                        | The row says it has none left and can still be picked                                                                | `e2e/order-stock-picker.spec.ts`                           | ⬜  | ⬜      |
| TC-UI-518-11 | Change request with a stock fabric | High     | An approved order                                  | Change request, pick another fabric from stock        | The request is made with the new text; the client page shows the text only                                           | `change-request.test.ts`                                   | ⬜  | ⬜      |
| TC-UI-518-12 | Archived item on an existing order | Medium   | An order linked to an item that was later archived | Edit the order and save                               | It saves; the line says only "From stock"                                                                            | manual only                                                | ⬜  | ⬜      |
| TC-UI-518-13 | Keyboard only                      | High     | Items in stock                                     | Arrow down, Enter; Escape; Tab                        | Enter picks and does not submit; the first Escape closes the list, the second the drawer                             | `combobox-keys.test.ts`, `e2e/order-stock-picker.spec.ts`  | ⬜  | ⬜      |
| TC-UI-518-14 | Arabic RTL on a phone              | High     | Phone width, Arabic                                | Open the list, pick, add                              | The list opens under the field, text and rows follow RTL, the list scrolls and is not cut off                        | manual only                                                | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

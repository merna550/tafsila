# Test cases — Orders: new fields, list view, dated stage track

| Field        | Value                             |
| ------------ | --------------------------------- |
| Issue        | #433                              |
| SRS          | FR-WS-05, FR-WS-06, FR-ORD-01..03 |
| Area         | ui                                |
| Last updated | 2026-12-16 (by PR for #433)       |

## Test data

A fresh account with a client "Salma Adel", a size M measurement set and one saved dress version (the e2e builds them). Screenshots: `screenshots/433/`.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                          | Priority | Preconditions         | Steps                                                                               | Expected result                                                                             | Automated by                                 | dev | staging |
| ------------- | ------------------------------ | -------- | --------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------- | --- | ------- |
| TC-ORD-433-01 | Create with a linked pattern   | High     | Client, saved version | New order, pick client, "From my library", design, version, price 3200, deposit 800 | Footer says remaining 2,400; the order page opens and its pattern card links to the version | `e2e/orders-details.spec.ts`                 | ⬜  | ⬜      |
| TC-ORD-433-02 | Stage dates                    | High     | An order              | Open the order, move it to sewing                                                   | Each reached stage shows its date, later stages show a dash                                 | `e2e/orders-details.spec.ts`, component test | ⬜  | ⬜      |
| TC-ORD-433-03 | List view search               | High     | Orders                | Open `?view=list`, type the number, then the client name, then nonsense             | Row shown for number and name; "no orders match" for nonsense                               | `e2e/orders-details.spec.ts`, unit test      | ⬜  | ⬜      |
| TC-ORD-433-04 | Arabic RTL and mobile layout   | Medium   | Orders                | Open board, list, drawer and order page in ar and en at 1280 and 390 px             | Matches the boards; no horizontal page scroll; drawer is indigo                             | manual (screenshots)                         | ⬜  | ⬜      |
| TC-ORD-433-05 | Order without pattern or dates | Medium   | Old order             | Open an order created before #427                                                   | Pattern card says none; track shows dashes; no error                                        | component test                               | ⬜  | ⬜      |

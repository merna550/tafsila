# Test cases — Order photos (API and order page)

| Field        | Value                                   |
| ------------ | --------------------------------------- |
| Issue        | #436                                    |
| SRS          | FR-ORD-06, FR-WS-17, FR-WS-19, FR-WS-20 |
| Area         | api                                     |
| Last updated | 2026-12-18 (by PR for #436)             |

## Test data

A fresh account with a client and an order (the e2e and the Postman journey build them). Screenshots: `docs/test-cases/ui/screenshots/436/`.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                            | Priority | Preconditions          | Steps                                                      | Expected result                                                                  | Automated by                                               | dev | staging |
| ------------- | -------------------------------- | -------- | ---------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------- | --- | ------- |
| TC-ORD-436-01 | Add, see after reload and remove | High     | An order               | On the order page add a big phone photo, reload, remove it | Strip shows it (scaled to 1600 px at most), still there after reload, then empty | `e2e/order-photos.spec.ts`, `routes/order-photos.test.ts`  | ⬜  | ⬜      |
| TC-ORD-436-02 | Seventh photo                    | High     | An order with 6 photos | Add another photo                                          | 409 `ORDER_PHOTO_LIMIT`; the add button is off and says six is the most          | `routes/order-photos.test.ts`, `order-photos-card.test`    | ⬜  | ⬜      |
| TC-ORD-436-03 | Wrong type or too big            | High     | An order               | `POST` with `image/gif`, then with 11 MB                   | 415 `PHOTO_TYPE_NOT_ALLOWED`, 413 `PHOTO_TOO_LARGE`                              | `routes/order-photos.test.ts`                              | ⬜  | ⬜      |
| TC-ORD-436-04 | Another user's order             | High     | Two accounts           | B calls POST, GET and DELETE on A's order photos           | 404 each; storage policy refuses B's direct read                                 | `routes/order-photos.test.ts`, `order-photos.test.sql`     | ⬜  | ⬜      |
| TC-ORD-436-05 | Empty position                   | Medium   | An order with no photo | `DELETE /api/orders/{id}/photos/3`                         | 404 `ORDER_PHOTO_NOT_FOUND`                                                      | `routes/order-photos.test.ts`                              | ⬜  | ⬜      |
| TC-ORD-436-06 | Files go with the order          | High     | An order with a photo  | Delete the order                                           | The files are removed; another user's files stay                                 | `routes/order-photos.test.ts`                              | ⬜  | ⬜      |
| TC-ORD-436-07 | Files go with the account        | High     | An order with a photo  | Delete the account                                         | `order-photos` is in the cleaned buckets                                         | `storage-files-remover.test.ts`, `storage-buckets.test.ts` | ⬜  | ⬜      |
| TC-ORD-436-08 | Upload fails                     | Medium   | An order               | Cut the network during the upload                          | An error is shown and the order keeps no empty place                             | `hooks/use-order-photos.test.ts`                           | ⬜  | ⬜      |
| TC-ORD-436-09 | Arabic and mobile                | Medium   | An order with 3 photos | Open the order page in Arabic at 390 px                    | Strip scrolls sideways, remove buttons on the start side, texts in Arabic        | manual (screenshots `436/`)                                | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

# Test cases — WhatsApp send dialog

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #434                        |
| SRS          | FR-WS-11                    |
| Area         | ui                          |
| Last updated | 2026-12-16 (by PR for #434) |

## Test data

A signed-in workshop with a client who has a phone (import a CSV row `name,010 1234 5678`) and an order with price 3200 and deposit 800.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                                     | Priority | Preconditions                                                  | Steps                                                                                               | Expected result                                                                                                         | Automated by                                                     | dev | staging |
| ------------ | ----------------------------------------- | -------- | -------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | --- | ------- |
| TC-WA-434-01 | Each kind fills name, piece, amount, time | High     | Order with a fitting appointment and a balance                 | 1. Open the order. 2. Press "Send update". 3. Switch between the three types in Arabic and English. | Text greets by first name and names the piece; stage name, "2,400" remaining and the fitting day and time appear        | `use-order-whatsapp-target.test.tsx`, `message-dialog.test.tsx`  | ⬜  | ⬜      |
| TC-WA-434-02 | Edit, copy and open in WhatsApp           | High     | Client with a phone                                            | 1. Edit the text. 2. Press "Copy text". 3. Press "Open in WhatsApp".                                | Preview follows the edit; clipboard holds the edited text; a `https://wa.me/<digits>?text=<edited>` link opens          | `e2e/whatsapp-send.spec.ts`                                      | ⬜  | ⬜      |
| TC-WA-434-03 | No phone, unavailable kinds               | High     | Client without a phone; order with nothing owed and no fitting | 1. Open the dialog.                                                                                 | "Open in WhatsApp" is disabled with a hint; copy still works; the reminder and fitting chips are disabled with a reason | `message-dialog.test.tsx`, manual                                | ⬜  | ⬜      |
| TC-WA-434-04 | Event written, text never stored          | High     | Opened WhatsApp from an order                                  | 1. Open WhatsApp. 2. Read the order history (`GET /api/orders/{id}/events`).                        | A `message` event with `data.template` only; another user's order answers 404                                           | `routes/orders-details.test.ts`, `order-message-events.test.sql` | ⬜  | ⬜      |
| TC-WA-434-05 | Client page and mobile layout             | Medium   | Client with an open order                                      | 1. Open the client page. 2. Press "WhatsApp message". 3. Repeat at 390 px width.                    | Dialog for the latest open order; stacked layout on a phone, no horizontal scroll                                       | manual (screenshots in `screenshots/434/`)                       | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

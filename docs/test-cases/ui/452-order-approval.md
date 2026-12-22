# Test cases — Client approval screen

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #452                        |
| SRS          | FR-WS-20                    |
| Area         | ui                          |
| Last updated | 2026-12-22 (by PR for #452) |

## Test data

Seeded accounts and records from `supabase/seed.sql` (see `docs/backend/seed-data.md`); the pro workshop's "Evening dress" order has a sent link.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                              | Priority | Preconditions        | Steps                                                 | Expected result                                                  | Automated by                           | dev | staging |
| ------------ | ---------------------------------- | -------- | -------------------- | ----------------------------------------------------- | ---------------------------------------------------------------- | -------------------------------------- | --- | ------- |
| TC-UI-452-01 | Send the link                      | High     | Order without a link | Open Client approval, press "Send the link"           | URL shown once with copy; timeline shows "sent"                  | `e2e/order-approval.spec.ts`           | ⬜  | ⬜      |
| TC-UI-452-02 | Timeline after the client opens    | High     | Link sent            | Open `/a/{token}` as the client, reload the screen    | "Opened the link" row                                            | `e2e/order-approval.spec.ts`           | ⬜  | ⬜      |
| TC-UI-452-03 | Note text shows                    | High     | Link opened          | Client leaves a note                                  | Note row shows her text                                          | `e2e/order-approval.spec.ts`           | ⬜  | ⬜      |
| TC-UI-452-04 | Approval moves order and chip      | High     | Link sent            | Client approves                                       | Chip "Approved", order at measuring, "Approved" pill on the card | `e2e/order-approval.spec.ts`           | ⬜  | ⬜      |
| TC-UI-452-05 | WhatsApp reminder                  | Medium   | Link not approved    | Press "WhatsApp reminder"                             | WhatsApp opens with the reminder text (no link)                  | manual only                            | ⬜  | ⬜      |
| TC-UI-452-06 | Change after approval needs reason | High     | Approved order       | Edit specs, change price, confirm without a reason    | Reason required; nothing sent until written                      | `e2e/order-approval.spec.ts`           | ⬜  | ⬜      |
| TC-UI-452-07 | Old link dead, new link works      | High     | Change request made  | Open the old URL, then the new one                    | Old: "link no longer valid"; new: the changed spec               | `e2e/order-approval.spec.ts`           | ⬜  | ⬜      |
| TC-UI-452-08 | Price and date difference logged   | High     | Change request made  | Read the timeline                                     | Change row with reason, price and day from/to                    | `model/timeline.test.ts`               | ⬜  | ⬜      |
| TC-UI-452-09 | Mobile layout                      | Medium   | 390 px width         | Open the screen                                       | Timeline first, preview below, no horizontal scroll              | screenshots                            | ⬜  | ⬜      |
| TC-UI-452-10 | English LTR                        | Medium   | English              | Open the screen                                       | Mirrored layout, English copy                                    | `e2e/order-approval.spec.ts`           | ⬜  | ⬜      |
| TC-UI-452-11 | Links off                          | Medium   | Public links off     | Press "Send the link"                                 | "Approval links are off" state                                   | `e2e/order-approval.spec.ts`           | ⬜  | ⬜      |
| TC-UI-452-12 | Token not leaked                   | High     | Link just made       | Check address bar, storage, requests made by the page | Token appears nowhere except the card                            | `e2e/order-approval.spec.ts`           | ⬜  | ⬜      |
| TC-UI-452-13 | Plain edit refused after approval  | High     | Approved order       | `PATCH` price through the API                         | `422 CHANGE_REQUEST_REQUIRED`                                    | `routes/order-change-requests.test.ts` | ⬜  | ⬜      |

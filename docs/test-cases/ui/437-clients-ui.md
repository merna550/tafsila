# Test cases — Clients list and client profile

| Field        | Value                        |
| ------------ | ---------------------------- |
| Issue        | #437                         |
| SRS          | FR-WS-01, FR-WS-02, FR-WS-03 |
| Area         | ui                           |
| Last updated | 2026-12-16 (by PR for #437)  |

## Test data

The pro seed user (`pro@tafsila.test`) with 5 clients and 6 orders (`docs/backend/seed-data.md`): Client 1 and Client 3 are late. Screenshots: `screenshots/437/`.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                           | Priority | Preconditions | Steps                                                                | Expected result                                                                                       | Automated by                                              | dev | staging |
| ------------- | ------------------------------- | -------- | ------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | --- | ------- |
| TC-CLI-437-01 | List columns                    | High     | Clients exist | Open Clients                                                         | Phone, last order with a stage dot, orders count, last measured and balance show for each client      | `clients-components.test.tsx`, `e2e/clients-list.spec.ts` | ⬜  | ⬜      |
| TC-CLI-437-02 | Late balance and old measures   | High     | A late order  | Look at the late client's row                                        | Balance pill has the late colours and says "Late"; an old or missing last measurement is red          | `clients-components.test.tsx`                             | ⬜  | ⬜      |
| TC-CLI-437-03 | Search by phone                 | High     | Clients exist | Type the last digits of a phone                                      | Only that client is listed                                                                            | `e2e/clients-list.spec.ts`                                | ⬜  | ⬜      |
| TC-CLI-437-04 | Owes filter                     | High     | Clients exist | Choose "Owes money"                                                  | Only clients with a balance are listed                                                                | `e2e/clients-list.spec.ts`                                | ⬜  | ⬜      |
| TC-CLI-437-05 | Empty state of each filter      | Medium   | None match    | Choose each filter on an account where nobody matches                | A message for that filter and a "Show everyone" button                                                | `clients-components.test.tsx`                             | ⬜  | ⬜      |
| TC-CLI-437-06 | New client with phone/area/tags | High     | Signed in     | New client, fill name, phone, area, tags, Save                       | She opens with phone, area and tags in the header; a taken or wrong phone shows under the phone field | `client-form.schema.test.ts`, `e2e/clients-list.spec.ts`  | ⬜  | ⬜      |
| TC-CLI-437-07 | Profile tabs                    | High     | A client      | Open her page and each tab                                           | Overview, measurements, orders, patterns and payments each load their data                            | `e2e/clients-list.spec.ts`                                | ⬜  | ⬜      |
| TC-CLI-437-08 | New order for her               | High     | A client      | On her page choose "New order for her"                               | The new-order drawer opens with her chosen                                                            | `e2e/clients-list.spec.ts`                                | ⬜  | ⬜      |
| TC-CLI-437-09 | RTL, LTR and mobile             | Medium   | -             | Open the list and a profile in Arabic and English at 1280 and 390 px | No overflow; the table is cards on mobile                                                             | Manual (screenshots)                                      | ⬜  | ⬜      |

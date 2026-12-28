# Test cases - Incoming requests

| Field        | Value                       |
| ------------ | --------------------------- |
| Issue        | #450                        |
| SRS          | FR-WS-19                    |
| Area         | ui                          |
| Last updated | 2026-12-18 (by PR for #450) |

## Test data

`pro@tafsila.test` / `Test1234!` has three new requests (Mona Adel, Salma Hassan, Dina Samir). Send more from `/w/pro-workshop`.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail

| ID            | Title                                                 | Priority | Preconditions                                    | Steps                                                 | Expected result                                                                                     | Automated by                                                        | dev | staging |
| ------------- | ----------------------------------------------------- | -------- | ------------------------------------------------ | ----------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | --- | ------- |
| TC-REQ-450-01 | Banner and Orders-entry badge follow the count (#534) | High     | Pro owner, new requests                          | Open /orders; accept or decline until none are left   | Banner and badge show the count and both disappear at zero                                          | `e2e/incoming-requests.spec.ts`                                     | ⬜  | ⬜      |
| TC-REQ-450-02 | Drawer shows each request                             | High     | Same                                             | Click "Review requests"; switch to English and Arabic | Photo or initial, name, piece, note, tags, time; RTL in Arabic, LTR in English                      | `components/request-components.test.tsx`                            | ⬜  | ⬜      |
| TC-REQ-450-03 | Accept creates client and order                       | High     | A new request, new phone                         | Accept and price with 1500 and deposit 500            | Order opens at "waiting for deposit", paid 500, photos in its strip, sizes in its notes, new client | `e2e/incoming-requests.spec.ts`, `routes/incoming-requests.test.ts` | ⬜  | ⬜      |
| TC-REQ-450-04 | Accept reuses a known phone                           | High     | Client with that phone                           | Accept the request                                    | No second client is created                                                                         | `routes/incoming-requests.test.ts`                                  | ⬜  | ⬜      |
| TC-REQ-450-05 | Accept twice is refused                               | High     | Two tabs on the drawer                           | Accept in both                                        | The second shows "already accepted or declined"; one order exists                                   | `routes/incoming-requests.test.ts`, pgTAP                           | ⬜  | ⬜      |
| TC-REQ-450-06 | Decline with the polite message                       | Medium   | A new request                                    | Decline and send a polite message                     | Request leaves the list; WhatsApp opens with the decline text; row deleted after 30 days            | `e2e/incoming-requests.spec.ts`                                     | ⬜  | ⬜      |
| TC-REQ-450-07 | Ask on WhatsApp                                       | Medium   | A new request                                    | Click "Ask on WhatsApp"                               | wa.me opens with the client's number and the reply text                                             | manual only                                                         | ⬜  | ⬜      |
| TC-REQ-450-08 | A non-image upload never runs                         | High     | A request whose photo is a renamed .html or .svg | Open the drawer                                       | Shown as a broken image only; no script runs, no link to the file                                   | `components/request-components.test.tsx` (markup)                   | ⬜  | ⬜      |
| TC-REQ-450-09 | Another workshop's request                            | High     | Two owners                                       | Call accept with the other owner's request id         | 404                                                                                                 | `routes/incoming-requests.test.ts`                                  | ⬜  | ⬜      |
| TC-REQ-450-10 | Phone width and keyboard                              | Medium   | 390 px wide                                      | Tab through the cards; press Escape                   | Cards stack, focus order follows reading order, Escape closes the drawer                            | manual only                                                         | ⬜  | ⬜      |

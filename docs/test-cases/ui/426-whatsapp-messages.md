# Test cases — WhatsApp messages and links

| Field        | Value                   |
| ------------ | ----------------------- |
| Issue        | #426                    |
| SRS          | FR-WS-11                |
| Area         | ui                      |
| Last updated | 2026-12-15 (by PR #426) |

## Test data

A test phone number that has WhatsApp, stored as E.164. Run once the first screen uses the helpers (#434).

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID           | Title                        | Priority | Preconditions       | Steps                                        | Expected result                                                                            | Automated by                                 | dev | staging |
| ------------ | ---------------------------- | -------- | ------------------- | -------------------------------------------- | ------------------------------------------------------------------------------------------ | -------------------------------------------- | --- | ------- |
| TC-UI-426-01 | Link opens WhatsApp, phone   | High     | Android phone       | 1. Open a message link for the test number   | WhatsApp opens with the Arabic text intact, lines and digits                               | `packages/utils/src/whatsapp.test.ts` (text) | ⬜  | ⬜      |
| TC-UI-426-02 | Link opens WhatsApp, desktop | High     | WhatsApp Web or app | 1. Open the same link                        | Same text, number prefilled                                                                | manual only                                  | ⬜  | ⬜      |
| TC-UI-426-03 | Share a PDF                  | Medium   | Small PDF           | 1. Share on phone 2. Share on desktop        | Phone: share sheet lists WhatsApp. Desktop: PDF downloads and WhatsApp opens with the text | `share-file.test.ts` (logic)                 | ⬜  | ⬜      |
| TC-UI-426-04 | Arabic wording review        | High     | Merna               | 1. Read the nine texts in `messages/ar.json` | Wording approved or changed                                                                | manual only                                  | ⬜  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

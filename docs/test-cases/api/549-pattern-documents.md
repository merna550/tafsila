# Test cases — Stored pattern documents

| Field        | Value                              |
| ------------ | ---------------------------------- |
| Issue        | #549                               |
| SRS          | FR-EDIT-01, FR-EDIT-02, FR-EDIT-04 |
| Area         | api                                |
| Last updated | 2026-12-29 (by the PR for #549)    |

## Test data

`trial@tafsila.test` has one drawing, `Seed square, longer` (`…e1`), with version 1 (`start`) and 2 (`manual`), and the design `Seed dress`. `pro@tafsila.test` is the other workshop. Requests: [tutorial](../../backend/tutorials/pattern-documents.md) or the Postman folder `pattern-documents`.

## Cases

Status legend: ⬜ not run · ✅ pass · ❌ fail (link issue)

| ID            | Title                              | Priority | Preconditions                    | Steps                                                                                                                       | Expected result                                                                    | Automated by                                                       | dev | staging |
| ------------- | ---------------------------------- | -------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------ | --- | ------- |
| TC-API-549-01 | Document from a saved pattern      | High     | A saved version                  | `POST` with `versionId`, then `GET` it                                                                                      | 201; same document; exports the same pieces as the version                         | `routes/pattern-documents.test.ts`                                 | ✅  | ⬜      |
| TC-API-549-02 | Two tabs                           | High     | One document, revision 1         | Save A, then save B, both on revision 1                                                                                     | B answers 409 `PATTERN_DOCUMENT_CONFLICT`; A is stored                             | `routes/pattern-documents.test.ts`, `pattern-documents.db.test.ts` | ✅  | ⬜      |
| TC-API-549-03 | Lost answer                        | High     | One document                     | Send the same save twice                                                                                                    | Both 200 with the same revision                                                    | same files                                                         | ✅  | ⬜      |
| TC-API-549-04 | First state always comes back      | High     | Many saves                       | Restore version 1, then the newest `auto`                                                                                   | Both states are readable; deleting version 1 answers 409                           | `services/pattern-documents.test.ts`                               | ✅  | ⬜      |
| TC-API-549-05 | Another workshop                   | High     | A document of `trial@`           | Call every route as `pro@`                                                                                                  | 404 everywhere; nothing changes                                                    | `routes/pattern-documents.test.ts`, `pattern-documents.test.sql`   | ✅  | ⬜      |
| TC-API-549-06 | Origin is locked                   | High     | A drawing and an engine document | Save with another `origin`; post an engine document without `copyOf`                                                        | 422 `PATTERN_DOCUMENT_ORIGIN_LOCKED`                                               | `domain/pattern-document.test.ts`, routes                          | ✅  | ⬜      |
| TC-API-549-07 | Autosave                           | High     | -                                | Edit quickly, lose the network, come back                                                                                   | One request at a time; ends on the newest document; `saved` only when stored       | `entities/pattern-document/autosave.test.ts`                       | ✅  | ⬜      |
| TC-API-549-08 | Broken, newer and too large        | Medium   | -                                | Repeated node id; `schemaVersion` 2; 1,000,001 bytes                                                                        | 422 with the place; 409 `TOO_NEW`; 413                                             | `routes/pattern-documents.test.ts`                                 | ✅  | ⬜      |
| TC-API-549-09 | Limits                             | Medium   | -                                | 11 creations or 61 saves in a minute; a 51st kept version                                                                   | 429; 409 `PATTERN_DOCUMENT_VERSION_LIMIT`                                          | `routes/pattern-documents.test.ts`                                 | ✅  | ⬜      |
| TC-API-549-10 | Deleting the design or the account | High     | An engine document               | Delete its design; delete the account                                                                                       | The document stays without `sourceVersionId`; everything is gone                   | routes and database tests                                          | ✅  | ⬜      |
| TC-API-549-11 | Past the API                       | High     | Signed in as `trial@`            | Write to both tables with the Supabase client: skip a revision, change the origin, forge a version, add a 51st kept version | Every write is refused                                                             | `pattern-documents.test.sql` 20 to 36                              | ✅  | ⬜      |
| TC-API-549-12 | Full workshop                      | Medium   | Over 100 MB stored               | Create; keep a version; save larger; save smaller                                                                           | The first three answer 409 `PATTERN_DOCUMENT_STORAGE_FULL`; the smaller save works | `pattern-documents.db.test.ts`                                     | ✅  | ⬜      |

## Manual run log

| Date | Env | Tester | Result | Notes |
| ---- | --- | ------ | ------ | ----- |

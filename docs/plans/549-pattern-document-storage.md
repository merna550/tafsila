# Plan: #549 Editor P1b, storage, versions and autosave

Based on [ADR-541](https://github.com/merna550/tafsila/blob/main/docs/decisions/541-pattern-editor.md), [ADR-548](https://github.com/merna550/tafsila/blob/main/docs/decisions/548-pattern-document-core.md), the [format page](https://github.com/merna550/tafsila/blob/main/docs/engine/pattern-document.md) and [ADR-535](https://github.com/merna550/tafsila/blob/main/docs/decisions/535-workshop-subscriptions.md). Covers FR-EDIT-04.

**No screen in this phase.** The save status, the version number and the "Versions (3)" button are already on the approved board `EditorPro`; P1c (#550) shows them using the hooks built here. The panel that button opens is **not drawn on any board**, so it needs a board before anyone builds it.

## What I measured while planning

44 design fixtures in size M as documents, on a throwaway local PostgreSQL 16:

| Finding                                                                                                              | Consequence                                                                                                                        |
| -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| JSON is 5.5 to 80 kB (median 16 kB); stored as `jsonb` it takes 7 kB on average and 35 kB at most                    | Whole copies are affordable; no diffs. A document with its start version and 20 automatic ones takes about 150 kB, 770 kB at worst |
| `openPatternDocument` takes 0.9 ms (median), 10 ms at most                                                           | The server checks the whole document on every save                                                                                 |
| `jsonb` refuses text holding `\^@` (22P05) or a broken surrogate pair (22P02)                                        | Checked before the write, or a hostile name becomes a 500                                                                          |
| `1e-300` takes 6 characters in JSON and about 300 as `jsonb` text; 20,000 of them are a small request and a huge row | The database limits the size too, not only the API                                                                                 |
| `jsonb` equality ignores key order                                                                                   | "Nothing changed" is one SQL comparison, no new hash                                                                               |
| `select ... for update` works with column-level update grants                                                        | Origin and owner columns stay locked                                                                                               |

## Acceptance criteria (this plan fills the placeholder in the issue)

- [ ] A document made from a saved version, saved and read back equals the one the adapter made, and exports identically.
- [ ] Two tabs on one document: the second save is refused with 409, and nothing is overwritten.
- [ ] A save whose answer was lost can be sent again without a false conflict.
- [ ] The first state of a document can always be restored. Restoring never loses the current state.
- [ ] Another workshop's document or version gives 404 on every route, and RLS refuses it in the database.
- [ ] `origin` cannot be changed by a save, except `detached` from false to true.
- [ ] The autosave controller sends one request at a time, always ends on the newest document, and reports `saved` only when the server has it.

## Approach, in commit order

1. **Contract** in `packages/schemas`.
2. **Migration**, pgTAP tests, Drizzle mirror, generated types.
3. **API**: port, memory and Supabase adapters, services, routes.
4. **Web entity**: query hooks and the autosave controller, tested with fake timers.
5. Docs, Postman journey, seed, test cases.

A document row holds the **working copy**. Autosave replaces it. A version is a full copy that is never changed.

## Database: `supabase/migrations/20261229120000_pattern_documents.sql`

The timestamp must be later than the newest migration on `main` when building.

| Table                       | Columns                                                                                                                                                                                                                            |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pattern_documents`         | `id`, `owner_id` (→ profiles, cascade), `title` (1 to 120), `category` null, `origin_kind`, `source_version_id` null, `document jsonb`, `revision int`, `last_version_no int`, `created_at`, `updated_at`; unique `(id, owner_id)` |
| `pattern_document_versions` | `id`, `document_id`, `owner_id`, `version_no`, `kind` (`start`, `auto`, `manual`), `document jsonb`, `created_at`; unique `(document_id, version_no)`                                                                              |

- `(source_version_id, owner_id)` → `pattern_versions (id, owner_id)`, `on delete set null (source_version_id)`: deleting the design keeps the drawing. `(document_id, owner_id)` → `pattern_documents`, cascade.
- `check (octet_length(document::text) <= 1500000)` on both tables (about 20% over the 1 MB request limit, because `jsonb` text has spaces).
- RLS on both, `owner_id = any (((select private.workshop_owner_ids('patterns'))::uuid[]))`; the permission name already exists. Documents: select, insert, delete, and update only of `title, category, document, revision, last_version_no, updated_at`. Versions: select, insert, delete; **no update**.
- **No admin read policy.** Labels can hold a client's name, and design-sharing consent (#369) covers specs and photos only.
- Indexes: `(owner_id, updated_at desc)` and `(source_version_id)`.

## API

| Method and path                                                 | Purpose                                                                                                                   |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/pattern-documents`                                   | One of `{ versionId }`, `{ document }`, `{ document, copyOf }`. 201 with the document, revision 1 and version 1 (`start`) |
| `GET /api/pattern-documents`                                    | `q`, `sourceVersionId`, `limit`, `offset`; light rows, never the document                                                 |
| `GET, DELETE /api/pattern-documents/{id}`                       | Read; delete with its versions                                                                                            |
| `PUT /api/pattern-documents/{id}`                               | Autosave: `{ document, baseRevision }` → `{ revision, lastVersionNo, updatedAt }`                                         |
| `GET, POST /api/pattern-documents/{id}/versions`                | List; keep the stored state as a `manual` version (`{ baseRevision }`)                                                    |
| `GET, DELETE /api/pattern-documents/{id}/versions/{versionId}`  | Read one; delete one (never `start`)                                                                                      |
| `POST /api/pattern-documents/{id}/versions/{versionId}/restore` | `{ baseRevision }` → the document                                                                                         |

New codes in `ERROR_CATALOGUE` and `docs/errors.md`:

| Code                             | Status | When                                                                                          |
| -------------------------------- | ------ | --------------------------------------------------------------------------------------------- |
| `PATTERN_DOCUMENT_INVALID`       | 422    | Breaks a format rule; `details.fields` holds path and code, first 20                          |
| `PATTERN_DOCUMENT_TOO_NEW`       | 409    | Written by a newer app; the page must be reloaded                                             |
| `PATTERN_DOCUMENT_CONFLICT`      | 409    | `baseRevision` is old                                                                         |
| `PATTERN_DOCUMENT_ORIGIN_LOCKED` | 422    | A save changes `origin`, or a posted document claims `engine` without `versionId` or `copyOf` |
| `PATTERN_DOCUMENT_TOO_LARGE`     | 413    | Over 1 MB                                                                                     |
| `PATTERN_DOCUMENT_VERSION_LIMIT` | 409    | A 51st `manual` version                                                                       |
| `PATTERN_DOCUMENT_START_LOCKED`  | 409    | Deleting the `start` version                                                                  |

The document travels as a loose object (`format`, `schemaVersion`, the rest open) and the service calls `openPatternDocument`. A strict route schema would refuse older documents on the day version 2 ships.

## Decisions (written to `docs/decisions/549-pattern-document-storage.md`)

1. **The server makes engine documents.** `{ versionId }` runs `runPattern` and `fromPatternResult` on the server. ADR-535 decides the tool from `origin.kind`, so a page must not be able to send our pattern as `blank`. `engine` documents therefore come only from `versionId`, or `copyOf` with the same origin.
2. **Optimistic lock by `revision`.** On a mismatch, if the stored document equals the sent one, the answer is success. This makes a repeated save safe.
3. **When versions are made.** Creation makes `start`. Before a save replaces the working copy, that copy is kept as `auto` if the newest version is 10 minutes old or more and differs. Restore first keeps the current state as `auto` if it differs, then replaces the working copy.
4. **How many are kept.** The newest 20 `auto` versions; older ones are deleted in the same transaction. `start` and `manual` are never deleted by the system. `last_version_no` only grows, so a number is never reused.
5. **Title and category come from the document.** The columns are copies for the list. A title must have 1 to 120 characters, like a design's.
6. **Limits against abuse, not plan limits:** 1 MB per document (13 times our largest pattern, over twice the 2,000-node stress case), 60 saves and 10 creations a minute per user. ADR-535 stays: nothing is refused because of a plan.
7. **Autosave timing:** 2 seconds after the last edit, at most 15 seconds after the first unsaved one, and at once when the tab is hidden.
8. **No copy on the device.** Unsent edits live in the open page: it keeps trying and warns before closing. Closing it while offline loses them. A device copy would leave client names on shared computers and needs a recovery screen.

## Autosave controller (web)

`createAutosave({ save, onState, now })` has `change(document)`, `flush()` and `dispose()`. States: `saved`, `pending`, `saving`, `retrying`, `conflict`, `failed` with the error code.

- One request at a time; edits made meanwhile wait, and the newest wins.
- After a network error, timeout, 429 or 5xx it sends **the same document again** first (2, 4, 8 and then every 30 seconds, or `Retry-After`), then the newer one. Sending the newer one first would give a false conflict when the lost save had in fact succeeded.
- `conflict` and other 4xx stop it. P1c then offers "open the other copy" or "keep mine as a copy" (`copyOf`).
- The tab-hidden save is a normal request. `keepalive` allows only 64 kB and our documents reach 80 kB.

## Files

**Create**

| File                                                                                                                                                                                                                                                        | Checked first, and why it does not fit                                                                                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/schemas/src/pattern-document-api.ts` + test                                                                                                                                                                                                       | `pattern-document.ts` is the file format; `pattern-versions.ts` stores engine inputs. Reuses `pageOf`, `pageQuerySchema` and `titleSchema`                       |
| `supabase/migrations/…_pattern_documents.sql`, `supabase/tests/database/pattern-documents.test.sql`                                                                                                                                                         | `pattern_versions` needs a spec, measurements and a design; a drawing has none                                                                                   |
| `packages/api/src/ports/pattern-document-repository.ts`                                                                                                                                                                                                     | `PatternVersionRepository` is append-only with no working copy                                                                                                   |
| `adapters/memory/pattern-document-repository.ts`; `adapters/supabase/pattern-document-repository.ts`, `pattern-documents-schema.ts`, `pattern-documents.db.test.ts`                                                                                         | One pair per port; the lock follows `appendIn` in `pattern-version-repository.ts`                                                                                |
| `packages/api/src/domain/pattern-document.ts` + test                                                                                                                                                                                                        | Origin rule, unstorable text, error mapping, version policy (`shouldSnapshot`, `versionsToPrune`), used by both adapters. Nothing similar exists                 |
| `packages/api/src/services/pattern-documents.ts`, `pattern-document-versions.ts` + tests                                                                                                                                                                    | Grouped like `services/stock.ts`; reuses `runPattern`                                                                                                            |
| `packages/api/src/routes/pattern-documents.ts` + test                                                                                                                                                                                                       | Follows `routes/pattern-versions.ts`                                                                                                                             |
| `packages/api/src/middleware/body-limit.ts` + test                                                                                                                                                                                                          | No body limit exists. Thin wrapper over `hono/body-limit`, already installed                                                                                     |
| `apps/web/src/entities/pattern-document/`: `index.ts`, `pattern-document-keys.ts`, `autosave.ts` + test, `hooks/use-autosave.ts` + test, `hooks/use-pattern-documents.ts`                                                                                   | `useDebouncedValue` has no maximum wait, queue or retry; `preview-controller.ts` drops old work, and a save must not be dropped. Shape follows `entities/design` |
| `docs/decisions/549-pattern-document-storage.md`, `docs/plans/549-pattern-document-storage.md`, `docs/test-cases/api/549-pattern-documents.md`, `docs/backend/tutorials/pattern-documents.md`, `docs/handbook/learning-log/549-pattern-document-storage.md` | Docs                                                                                                                                                             |

**Change**

- `packages/schemas/src/index.ts`, `designs.ts` (export `titleSchema`).
- `packages/api/package.json` (`@tafsila/pattern-document`, workspace link), `src/app.ts`, `src/container.ts`, `src/domain/errors.ts`, `src/dev/test-server.ts`, `src/test-support/memory-app.ts`, `adapters/memory/memory-store.ts`, `adapters/memory/account-deletion.ts`, `adapters/supabase/rejecting-repositories.ts`, `database.types.ts` (generated), `schema.test.ts`.
- `apps/web/package.json`, `apps/web/next.config.ts` (`transpilePackages`), `pnpm-lock.yaml`. #550 needs the same lines; the second to merge rebases.
- `scripts/gen-postman.mjs` (journey folder), `postman/journey.json`, `postman/err-cases.json`, the generated collection and `packages/api/openapi.json`.
- `supabase/seed.sql`, `docs/backend/seed-data.md`: one `blank` document with two versions for the trial user.
- `docs/SRS.md` (FR-EDIT-01, FR-EDIT-04, API table, data tables), `docs/errors.md`, `docs/engine/pattern-document.md` ("no table uses it yet" goes), `docs/CONTEXT_MAP.md`, `CLAUDE.md` status.

**No new external dependency.** `node scripts/needs-interactive.mjs` answers `no`.

## Tests

| Kind          | Cases                                                                                                                                                                                                                                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit, domain  | Origin: `detached` false→true allowed, true→false refused, changed `versionId` or `kind` refused. Snapshot at 9:59 no, 10:00 yes, same content no. 21 `auto` + 1 `start` + 3 `manual` prunes exactly the oldest `auto`. Text with `\^@` and with `\ud800` refused                                                  |
| Property      | Random saves, manual versions and restores on the memory adapter: the revision grows by 1 per real change, version numbers never repeat, `start` equals the first document, at most 20 `auto`                                                                                                                      |
| Routes        | Every route: success, 401, another user's id 404. Body of 1,000,001 bytes 413. `schemaVersion: 2` gives `PATTERN_DOCUMENT_TOO_NEW`. `squareDocument` with a repeated node id gives 422 with `DUPLICATE_NODE_ID`. Seed dress version → document → `toPatternResult` equals the version's pattern as ADR-548 defines |
| Database (CI) | Two parallel saves on revision 1: one succeeds, one conflicts. A failure after the snapshot rolls everything back. 20,000 × `1e-300` gives 413, not 500                                                                                                                                                            |
| pgTAP         | RLS for both tables; no update of `owner_id`, `origin_kind`, `source_version_id` or any version; a foreign `source_version_id` refused; deleting the design clears the link and keeps the document; deleting the account removes both                                                                              |
| Autosave      | Fake timers: 10 edits in 1 s → 1 save; edits every second for 60 s → a save at least every 15 s; an edit during a save → one more with the newest; lost answer, then new edits → same document first, no conflict; 409 stops; `flush` waits for the running save                                                   |
| e2e, visual   | None: no screen. P1c covers the flow                                                                                                                                                                                                                                                                               |

**Manual cases** (`docs/test-cases/api/549-pattern-documents.md`, Postman): TC-API-549-01 create from a version; 02 save and read back; 03 same save twice; 04 old `baseRevision`; 05 keep a version; 06 restore, then restore the state before it; 07 delete the start version (refused); 08 another user's id; 09 delete the design, the document stays; 10 delete the document. Two tabs, offline and closing the page are manual cases of P1c.

## Risks

| Risk                                                                                                        | Handling                                                                                                                                                          |
| ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Supabase Free holds 500 MB: about 3,000 documents with a full history                                       | 20-version limit; the numbers go in the ADR. Large documents from many accounts could still fill it: accepted until the beta, with the size query in the tutorial |
| A user can write to the tables with her own token and skip the API checks, as with `pattern_versions` today | Only her own data is affected. The size check, RLS and column grants still hold, and every reader validates. #567 must not trust `origin` from the table alone    |
| Two open computers                                                                                          | 409, never a silent overwrite                                                                                                                                     |
| An older engine version no longer drafts                                                                    | 422 `PATTERN_INVALID`, nothing is created                                                                                                                         |
| Docker is missing in cloud sessions                                                                         | Database tests run in CI, as for earlier migrations                                                                                                               |

## Not here

The versions panel and conflict dialog (P1c, after a board), photos and `assetId` storage (P3a #556), plan checks (#567), sharing a document, naming a version.

**Size:** L stays. **Build:** `build:opus` stays: concurrency, RLS and the retry order are easy to get subtly wrong. No decision is needed before building.

---

_Generated by [Claude Code](https://claude.ai/code)_

## Deviations

- Keeping the same state twice by hand returns the version that already holds it, so a repeated request does not fill the 50 places.
- The version a restore brings back is protected from the clean-up of `auto` versions; without it, repeating a restore of the oldest one answered 404.
- The delete policy of the versions table also refuses `start`; the plan had this rule only in the service.
- After a refusal (4xx) the next edit, or `flush`, tries again; the plan said the controller stops. A refused document is often corrected by the next edit. A conflict does stop it.
- `useAutosave` keeps the revision in the page and has `adopt(revision)` for a page that shows a restored state.
- `storedInputs(version)` in `domain/run-pattern.ts` replaced three copies of the same mapping, because this feature needed a fourth.
- `database.types.ts` was extended by hand: Docker is not available in the cloud session. `schema.test.ts` compares both tables with the Drizzle schema.
- The security audit added a limit of 20,000 list items per document and 100 MB per workshop, with the code `PATTERN_DOCUMENT_STORAGE_FULL`.
- The limits, the revision lock and the origin rule are also triggers in the migration, because a direct PostgREST call uses the same role as the API (audit of the PR). A save that makes a drawing smaller works in a full workshop, without an `auto` version.
- No hooks for the list and for deleting: no screen of P1c uses them.

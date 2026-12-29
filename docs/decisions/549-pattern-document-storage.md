# ADR-549 · 2026-12-29 · Pattern documents are stored whole, with a revision and kept versions

**Context:** Phase P1b of the [pattern editor](541-pattern-editor.md) saves the [document](../engine/pattern-document.md) of [ADR-548](548-pattern-document-core.md). `pattern_versions` cannot hold it: a row there needs a spec, measurements and a design, and a drawing has none.

**Decision:**

1. **The server makes engine documents.** `POST { versionId }` runs the engine and `fromPatternResult` on the server. The plan gates of [ADR-535](535-workshop-subscriptions.md) read `origin.kind`, so a page must not be able to send our pattern as `blank`, or a drawing as `engine`. An `engine` document comes only from `versionId`, or from `copyOf` with the same origin. A save may change only `detached`, from false to true; a restore may bring false back.
2. **Optimistic lock by `revision`.** A save names the revision it was based on. When it is not the current one, the save is refused with `PATTERN_DOCUMENT_CONFLICT`, unless the stored document equals the sent one: then the answer is success, so a save whose answer was lost can be repeated.
3. **When versions are made.** Creation makes `start`. Before a save replaces the working copy, that copy is kept as `auto` if it differs from the newest version and that one is 10 minutes old or more. A restore first keeps the current state, unless the newest version already holds it. Keeping the same state again by hand returns the newest version when it is an equal `manual` one.
4. **How many are kept.** The newest 20 `auto` versions; older ones are deleted in the same transaction. The version a restore brings back is never the one deleted, so the restore can be repeated. `start` and `manual` are never deleted by the system, `start` not by the user either (the service and the delete policy both refuse). `last_version_no` only grows.
5. **Title and category come from the document.** The columns are copies for the list.
6. **Limits against abuse, not plan limits:** 1 MB per request, 1,500,000 characters per stored document, 50 `manual` versions, 60 writes and 10 creations a minute per user. The security audit added two: 20,000 list items per document (1 MB of zeros cost the check half a gigabyte of memory), and 100 MB of compressed content per workshop (one account could fill the free database in half an hour). The seed dress takes 9 kB compressed (23 kB as text; our largest pattern is 80 kB as text). ADR-535 stays: nothing is refused because of a plan.
7. **Autosave timing:** 2 seconds after the last edit, at most 15 seconds after the first unsaved one, and at once when the tab is hidden. After a network error, timeout, 429 or 5xx **the same document** goes again first (2, 4, 8, then every 30 seconds, or `Retry-After`): sending the newer one first would give a false conflict when the lost save had succeeded.
8. **No copy on the device.** Unsent edits live in the open page, which keeps trying and warns before it is closed. Closing it while offline loses them. A device copy would leave client names on shared computers and needs a recovery screen.
9. **No admin read.** Labels can hold a client's name, and the consent of #369 covers specs and photos only.
10. **The limits live in the database.** The API writes as `authenticated` (ADR-035), the same role as a direct PostgREST call, so revoking the grants would stop the API too, and a function that role may call would be open to both. Triggers therefore hold the rules for every caller: revision and version numbers move by one, the origin stays, a version is a true copy of the working copy, 50 `manual` versions, 100 MB and 5,000 documents per workshop, one writer at a time per workshop. The API turns their constraint names into its codes.
11. **A full workshop can still make a drawing smaller.** Such a save skips the `auto` version, which has no room. A restore that must keep the current state is refused until something is deleted.
12. **A document travels as a loose object** and the service calls `openPatternDocument`. A strict route schema would refuse every older document on the day format version 2 ships.

**Reason:** whole documents are 6 to 80 kB, so a row per state is cheap and every version can be read alone. A revision needs no lock that a closed tab could hold.

**Alternatives rejected:** storing the edit commands (every old command would have to stay readable for ever); last write wins (it loses work without a word); merging two tabs (a drawing has no safe automatic merge); documents in Storage (no transaction with the revision).

**Known limit:** the database cannot tell who drew a pattern. A user can always remove the origin of our pattern and post it as her own drawing, through the API as well, so the gates of ADR-535 must not rely on `origin` alone.

**Revisit when:** a new format version changes `origin` (the trigger compares it), the database passes half of the free 500 MB (query in the [tutorial](../backend/tutorials/pattern-documents.md#size)), or two people must edit one pattern together.

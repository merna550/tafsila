# Stored pattern documents (FR-EDIT-04)

The pattern editor saves its [document](../../engine/pattern-document.md) here. Decision: [549](../../decisions/549-pattern-document-storage.md). Examples use `trial@tafsila.test`.

## Make one

```bash
curl -X POST "$API/api/pattern-documents" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"versionId":"'$VERSION'"}'
```

`{"versionId"}` opens a saved pattern: the server draws it. `{"document"}` stores a drawing (`origin.kind` `blank` or `import`). `{"document", "copyOf"}` stores a copy, and is the only way to post an `engine` document. The answer has the document, `revision` 1 and `lastVersionNo` 1.

## Save

```bash
curl -X PUT "$API/api/pattern-documents/$ID" ... -d '{"baseRevision":1,"document":{...}}'
```

The answer is `{ revision, lastVersionNo, updatedAt }`; send that `revision` next time. An old `baseRevision` answers 409 `PATTERN_DOCUMENT_CONFLICT`, except when the stored document already equals the sent one. A web page does not call this itself: use `useAutosave` of `@/entities/pattern-document`.

```tsx
const opened = usePatternDocument(id); // render the editor with key={id} once it is loaded
const autosave = useAutosave({ id, revision: opened.data.revision });
autosave.change(document); // after every edit
if (await autosave.flush()) keepVersion.mutate(autosave.revision()); // before keep and restore
autosave.adopt(restored.revision); // after a restore, then show restored.document
```

## Versions

| Call                                                          | What it does                                          |
| ------------------------------------------------------------- | ----------------------------------------------------- |
| `GET …/{id}/versions`                                         | All versions, newest first, without documents         |
| `POST …/{id}/versions` `{"baseRevision"}`                     | Keeps the stored state (at most 50)                   |
| `GET …/{id}/versions/{versionId}`                             | One version with its document                         |
| `POST …/{id}/versions/{versionId}/restore` `{"baseRevision"}` | Keeps the current state, then brings the old one back |
| `DELETE …/{id}/versions/{versionId}`                          | Deletes a kept version; the first answers 409         |

`start` is the first state, `auto` is kept by the server at most every 10 minutes (the newest 20 stay), `manual` is kept by the user. Codes: [errors](../../errors.md#pattern-documents-issue-549).

## Size

Supabase Free allows 500 MB for the whole database. Run this in the SQL editor to see the share of the documents:

```sql
select pg_size_pretty(pg_total_relation_size('public.pattern_documents')) as documents,
  pg_size_pretty(pg_total_relation_size('public.pattern_document_versions')) as versions,
  pg_size_pretty(pg_database_size(current_database())) as database;
```

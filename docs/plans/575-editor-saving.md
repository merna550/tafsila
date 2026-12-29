# Plan: #575 Connect the editor to the document storage

The plan is in the issue; it carries out what the approved plans of [#550](550-editor-screen.md) and [#549](549-pattern-document-storage.md) left for this step.

1. **Open.** The editor asks for the newest stored document of the pattern version (`sourceVersionId`); without one it creates it (`POST { versionId }`). The worker draws the stored document.
2. **Save.** Every change goes to `useAutosave` (2 s after the last edit, 15 s at most). The disabled "Soon" button and the "export before you leave" notice go away. File > Save and Ctrl+S save at once.
3. **State.** Badge beside the title and a text in the status bar, as on the board `EditorPro`.
4. **Versions.** Button "Versions (n)" as on the board; it opens a sheet with the list, "Keep a version now", restore and delete.
5. **Conflict (409).** A dialog with two choices: open the other copy, or keep mine.
6. **Leaving.** Leaving saves first. It asks only when the save did not succeed; closing or reloading asks while something is unsaved.

## Deviations

| Planned (in #549 or #550)                               | Built                                                                                                         | Why                                                                                                                                                            |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| At a conflict, "keep mine as a copy" (`copyOf`)         | The other drawing is kept as a version and mine is saved on top                                               | The editor is reached from a pattern version, so a second document of it could not be opened again ([decision 575](../decisions/575-editor-saving.md), item 5) |
| `usePatternDocument(id)` and `useCreatePatternDocument` | `useVersionDocument(versionId)`, which finds or makes the document; `fetchPatternDocument(id)` for a conflict | Nothing opens a document by its id yet, and finding and making belong together                                                                                 |
| `adopt(revision)`                                       | `adopt(stored)`                                                                                               | The page must also know whether the stored drawing is marked as edited, or an undo after a save is refused                                                     |
| The editor worker drafts the version                    | It draws the stored document                                                                                  | The server makes the document (ADR-549), so drafting on the page would be a second source                                                                      |
| A board for the versions list first                     | Built from the shared `Sheet`, `Dialog` and `Badge`                                                           | Asked by the coordinator of the build; the PR lists what needs a drawing                                                                                       |

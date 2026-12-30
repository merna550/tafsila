# ADR-575 · 2026-12-29 · The editor saves by itself: one drawing per pattern version, and the user settles a conflict

**Context:** The editor screen ([decision 550](550-editor-screen.md)) was built before the storage ([ADR-549](549-pattern-document-storage.md)) could be used from it. The board `EditorPro` draws the badge "Saved" and the button "Versions (3)", but not the list that button opens, nor what happens when a save is refused.

**Decision:**

1. **A pattern version has one drawing in the editor.** Opening asks for the newest document with this `sourceVersionId` and makes it (`POST { versionId }`) when there is none. Looking first also means that a lost answer does not leave a second drawing. The worker no longer drafts the version: it draws the stored document.
2. **The document is made at the first visit,** not at the first edit. The first state is then on the server before anything changes, two tabs work on the same document, and one row for each opened version costs about 9 kB.
3. _(Refined by [decision 550a](550a-editor-phone.md).)_ **What the user sees:** saved, saving (also during the 2 seconds before a save, so the badge changes once), trying again, not saved, changed elsewhere. Only the last three also show a line over the canvas, with what to do.
4. _(Buttons and words changed by [decision 550a](550a-editor-phone.md).)_ **A conflict is settled by the user:** "Go on with mine" keeps the other drawing as a version by hand and then saves mine on top; "Open the other drawing" drops the unsaved edits of this page and says so. The question can be closed to look at the drawing first; nothing is saved until it is answered.
5. **No copy as a second document,** although the plan of #549 named it (`copyOf`). The editor is reached from a pattern version, so of two documents of one version only the newest could ever be opened again, and the other one would be lost to the user. The versions list already holds "the other one" safely.
6. **The mark "edited" stays on the server** once it was sent. Undoing every edit takes the badge away on screen, but the server refuses to take the mark off (ADR-549), so the page keeps it on what it sends. After the next visit the badge is there again; restoring the first version removes it for good.
7. **Restoring needs no confirmation,** because the drawing before it is kept. It empties the undo steps. Deleting a version asks first.
8. **Versions can be deleted here,** because the API answers "delete one first" at 50 kept versions.
9. **Leaving saves first** and asks only when that failed. Closing or reloading the page asks while something is unsaved. The browser's Back button inside the app sends the last edits without asking.
10. **The note about the engine** now compares the engine that drew the document with the one of the pattern version. The stored drawing does not change when the engine does.

**Reason:** a tailor should never think about saving, and must never lose a drawing without having chosen to.

**Alternatives rejected:** making the document at the first edit (the save would have to create, look and retry in one step, and two tabs could make two documents minutes apart); overwriting in silence; merging two drawings.

**Known limit:** two tabs that open a version for the very first time in the same second can make two documents; the one changed last is opened after that. The other one stays in the database.

**Revisit when:** drawings that do not come from a pattern version can be opened (P2a).

# ADR-550a · 2026-12-30 · Pattern editor on a phone, and how saving, versions and conflicts look

**Context:** [Decision 550](550-editor-screen.md) only showed the pattern below 1024 px, and [decision 575](575-editor-saving.md) built the versions sheet and the conflict question without a board. The board `EditorMobile` ([boards](../design/pattern-editor/README.md)) draws all of them.

**Decision:**

1. **Everything below 1024 px gets the phone layout,** a tablet held upright too: a bar with the name, the save badge, undo and redo; the canvas; five tools of at least 48 px. No tool is taken away: the panels and every menu entry are in the sheets "Layers" and "More".
2. **One finger edits, two fingers zoom and move the view,** on every screen. One finger on an empty place does nothing. This also replaces moving the view with one finger on a small screen.
3. **Tapping "Nodes" without a piece says to choose one,** because nodes belong to a piece.
4. **Six states, five badges:** saved, saving, unsaved edits, could not save, offline. A drawing that was changed elsewhere shows "unsaved edits", because the question about it says the rest.
5. **The line about saving is above the canvas,** not over it, and stays until a save works. It does not come or go during a drag, because the canvas would move under the finger.
6. **A failed save is tried after 2, 4 and 8 seconds, then every 30 seconds,** and at once when the connection is back. A signed-out or refused session is tried every 30 seconds too. A drawing the server calls wrong is not sent again by itself.
7. **"Download a copy" gives the whole drawing as a `.tafsila.json` file.** The editor cannot open such a file yet, and the notice says so. It is a last resort, for support or for the import of a later phase.
8. **Leaving asks only when saving failed.** Closing or reloading the tab shows the browser's own question while anything is unsaved, because there is no time to try first.
9. **The conflict question has the order of the board:** open the newer version, go on with mine and keep the other as a version, cancel. The text says that the first one drops the unsaved edits of this page, which the board does not say. Cancel saves nothing; the line above the canvas brings the question back.

**Different from the board:** versions have no names of their own (the API keeps only a number and a kind); no handle on the sheets, because they cannot be dragged; "نقطة" and not "عقدة", and words that fit any reader ([copy rules](../design/copy.md)); measuring is visible and says "Soon" (P3a); dark stays the first look.

**Reason:** a tailor at the cutting table has a phone in her hand. A small correction must be possible there, and she must always know whether it is saved.

**Alternatives rejected:** a phone page with its own menus (two lists to keep in step); moving the view with one finger on an empty place (a finger that misses a node by a little would move the drawing).

**Known limits:** not tried on a real iPhone or iPad. A notice covers the lower part of a sheet for a few seconds.

**Revisit when:** measuring is built (P3a), a file can be opened in the editor, or versions get names.

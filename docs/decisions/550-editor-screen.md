# ADR-550 · 2026-12-29 · Pattern editor screen: what it does before saving exists

**Context:** Phase P1c of the [pattern editor](541-pattern-editor.md) puts the screen on the boards `EditorPro` and `DrawStyle` ([boards](../design/pattern-editor/README.md)). Saving is built next to it in P1b (#549), and most tools of the board belong to later phases. Merna approved the plan on the issue, with item 1 and the changed colours named in her approval.

**Decision:**

1. **A failing check no longer blocks every export of an edited drawing.** Moving one node by 10 mm on both axes fails 44 of 88 cases, nearly always because the neighbour piece was not changed yet. So:
   - `STRUCT_OPEN_PATH`, `STRUCT_SELF_INTERSECTION` and `STRUCT_MISSING_SA` refuse the export and name the piece.
   - Any other failure is listed, and a second press exports anyway.
   - A generated pattern keeps the old rule: any failure refuses. This refines [ADR-548](548-pattern-document-core.md), which left the choice to the exporter.
2. _(Replaced by [decision 575](575-editor-saving.md): the drawing is saved.)_ **Nothing is saved yet.** The storage of [#549](549-pattern-document-storage.md) was built at the same time and is not connected to the screen. The status bar says "Not saved", a notice says to export first, Save is a disabled button marked "Soon", and leaving by the back button, the File menu, closing or reloading asks first.
3. **An edited export says so.** After the first geometry edit "(معدّل)" or "(edited)" is added to the title, and so to the cover, the footer and the file name.
4. **First geometry edit:** one message, then a badge "Edited by hand". Undoing back to the start removes the badge. Moving a whole piece is not a geometry edit.
5. **Shortcuts read the physical key** (`event.code`), because V and A type other letters on an Arabic keyboard. Undo is Ctrl or Cmd+Z; redo is Ctrl or Cmd+Shift+Z, or Ctrl+Y. Arrows move the selection 1 mm, with Shift 10 mm.
6. **Dark is the first look,** as on the board. The choice is kept on the device.
7. **No plan check now.** The tool id for the plans is `pattern_editing` ([ADR-535](535-workshop-subscriptions.md)); #566 and #567 add the check.
8. **Below 1024 px the page only shows, zooms and exports.** The phone screen has no board yet.
9. **Tools of later phases stay visible** and can be reached with the keyboard; they are marked as disabled and their hint says "Soon". A tool that cannot be found looks missing, not planned.
10. **One table holds the line style.** `LINE_STYLES` in `@tafsila/engine/viewer` gives the weight and dash of every line for the editor, the viewer, SVG and PDF; print uses 0.15 mm for each screen unit. Lines on paper changed a little (cut line 0.36 mm); no geometry did, so `ENGINE_VERSION` stays.
11. **Colours differ from the boards where contrast was too low:** a lighter indigo for text and buttons on dark, a darker construction line on light, and lighter dart and middle signs on dark. `scripts/design-tokens-contrast.test.mjs` guards the pairs.
12. **A side without length is drawn as nothing.** Snapping makes it easy to put a node exactly on its neighbour, and measuring such a side threw. The drawing now skips it; its edge and notches come back when the node moves away.

**Reason:** a tailor changes one piece and then its neighbour. An export that refuses in between is useless, and one that hides the mismatch is dangerous, so the screen says it and lets her decide. Only a cut line that cannot be cut is refused.

**Alternatives rejected:** hiding the tools that are not built (the board shows the full program and Merna approved it); saving to the browser until #549 (two stores to keep in step, for days); moving nodes on the cut line as the board draws them (the cut line is worked out from the stitch line, so the nodes lie on the stitch line).

**Revisit when:** the screen is connected to the storage (item 2), the phone board is approved, or P2b repairs crossing cut lines.

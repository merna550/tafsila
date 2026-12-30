# ADR-552 · 2026-12-30 · Drawing in the pattern editor: document format 2, closed lines are pieces, open lines stay lines

**Context:** The editor could change pieces but not draw. Drawing needs internal and construction lines, guides and working layers, and the [document format](../engine/pattern-document.md) had no place for lines and guides. Merna approved the [plan](../plans/552-drawing-tools.md).

**Decision:**

1. **Format version 2** adds the lists `lines` and `guides`. A version 1 document is upgraded when it is read and stored as version 2 at the next save.
2. **A closed line becomes a piece, an open one stays a line.** A drawn piece has one edge per side, of kind `other`, so each side can have its own allowance at once.
3. **Name and count cut the link to the design;** lines, guides, layers and turning a piece do not, because none of them changes a piece. The printed name label follows a new name.
4. **The eye of a layer is saved, the eye of a piece is not.** A hidden layer is not snapped to, a locked one is. Hidden pieces are still printed, with a note (slice C).
5. **Internal lines are printed from P2b (#553) on,** together with the match marks.
6. **A locked layer refuses every change of what lies on it,** in one place (`applyCommand`). Removing a piece is refused too when one of its internal lines is locked.
7. **Pieces lie on layers of pieces and lines on construction layers.** The commands keep it; the schema does not check it.
8. **The snap order decides, not the distance:** node, crossing, middle, alignment or direction, guide, grid.
9. **The editor page may load the crossing code of the engine** through `@tafsila/engine/drawing`, never drafting code. A dependency rule and the bundle guard check it.

**Reason:** with optional fields an editor page that is still open during a release would delete the new lines in silence, because unknown fields are dropped. With a new version it refuses the document and the stored one stays whole.

**Alternatives rejected:** optional fields in version 1 (above); converting all rows in the database (a mistake would touch every drawing at once, and reading does the same job); one edge for the whole outline of a drawn piece (no side could have its own allowance); crossing code of its own in the page (a second set of geometry to test).

**Cost to change:** item 1 needs another migration once this is released. The others are cheap.

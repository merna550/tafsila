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

10. **Escape takes back one point,** as the board says, not the whole shape. With nothing drawn it puts the tool away. Undo does the same before it goes back an edit.
11. **Changing the tool keeps a line of two points or more** as an open line, and drops anything shorter. A polygon is then a line too: closing it unasked could make a piece nobody wanted.
12. **The cut and stitch lines have an eye but no lock in the Layers tab.** The board gives them a lock, but the cut line is computed and the stitch line is the piece, so locking the layer of the pieces is the same thing. Their eyes and the switches of the guides last for one visit, like the grid; guides themselves are saved.
13. **An export prints hidden pieces and offers to leave them out.** Nothing is left out by itself.
14. **The phone toolbar has a sixth button, "Draw",** which opens the tools in a sheet. The keys Enter and Escape become the buttons "Finish" and "Remove the last point" there and on a touch screen.
15. **Directions are shown from 0 to 359 degrees,** 0 to the right and 90 down. A minus sign moves to the wrong side of the number between Arabic words.

**Reason:** with optional fields an editor page that is still open during a release would delete the new lines in silence, because unknown fields are dropped. With a new version it refuses the document and the stored one stays whole.

**Alternatives rejected:** optional fields in version 1 (above); converting all rows in the database (a mistake would touch every drawing at once, and reading does the same job); one edge for the whole outline of a drawn piece (no side could have its own allowance); crossing code of its own in the page (a second set of geometry to test).

**Cost to change:** item 1 needs another migration once this is released. The others are cheap.

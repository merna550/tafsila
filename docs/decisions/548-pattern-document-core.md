# ADR-548 · 2026-12-28 · Pattern document core: what the format means where it was open

**Context:** Phase P1a of the [pattern editor](541-pattern-editor.md) puts the [document format](../engine/pattern-document.md), its commands and the adapter to `PatternResult` on `main`. The planner ran the adapter over 44 designs in 25 sizes and found cases the format page had left open. Nothing is stored before P1b, so all of this is cheap to change until then.

**Decision:**

1. **`other` is a pattern category, not a garment category.** `garmentCategorySchema` feeds designs, AI analysis, the pickers and admin, and none can handle `other`. `patternCategorySchema` = garment categories + `other`, used only by `PatternResult.meta` and the document. A document without a category exports as `other`.
2. **Only the engine makes the cut line.** When it throws, or returns a line with a gap above 0.05 mm, the piece keeps its stitch line and `STRUCT_MISSING_SA` fails. When the line crosses itself, `STRUCT_SELF_INTERSECTION` fails. P2b adds the repair.
3. **Allowances follow the settings.** On opening, the setting of each kind is the value most of its edges use (a tie takes the larger); only different edges keep their own number. A fold is always 0.
4. **An edge may cross the start node.** `toPatternResult` then starts the outline at that edge, because the engine reads an edge from its first to its last segment.
5. **Marks on a moved line are reported, not corrected.** Dart legs within 0.01 mm of a moved node move with it. A notch keeps its distance from the start of its edge, so it slides when that start moves, also when it marks a dart that stays. Everything else stays, and `DART_OFF_EDGE`, `DART_APEX_OUTSIDE` (FR-VAL-07) or `NOTCH_OFF_EDGE` (FR-VAL-04) fails when it no longer fits. The exported notch then sits at the nearest end of its edge, so the failed pattern can still be drawn.
6. **Labels.** The stored labels are printed until the first geometry edit. After it, and for drawn or imported pieces, name, cut, size and the 10 cm square are placed again: name and size keep the stored text (this keeps a client label), cut text follows the piece.
7. **Node types stay true.** `smooth` lines up the two handles and keeps their lengths; `symmetric` also gives both the mean length. A node without two handles refuses both types. A node inserted beside a symmetric one turns that one into `smooth`, because its handle gets shorter.
8. **Refused commands do nothing.** An unknown id, a number that is not finite or above 20 m, a negative allowance, removing a node an edge needs, and going below 3 nodes return the same object and add no history entry.
9. **An allowance does not detach an engine document;** the five geometry commands do.
10. **Known engine gap, not fixed here.** 10 of the 1100 generated patterns (princess blouses in small sizes, the button-front dress in `full-figure`) have a cut line with a joint 0.011 to 0.018 mm apart, more than the 0.01 mm `patternResultSchema` allows. It cannot be seen or cut, but the result fails the schema. The fix belongs in `offsetPath` and raises `ENGINE_VERSION`.
11. **A single notch fails.** `NOTCH_BROKEN_REF` fails for a notch that pairs with nothing, for a document as for the engine. Drawn pieces will need free notches; P2b decides.

"Identical until edited" (FR-EDIT-02) means: same pieces, edges, notches and failing checks; every coordinate within 1e-9 mm; printed SVG numbers within 0.01 mm. A node keeps one position where the engine leaves rounding gaps of up to 8e-12 mm between two segments, and that turns one printed `212.13` into `212.12` in one of the 1100 patterns.

**Reason:** a document must never lie about the drawing, and an export must never crash or print a wrong cut line. A failing check does both jobs, because the PDF and nesting workers already refuse a failed pattern.

**Alternatives rejected:** adding `other` to `garmentCategorySchema` (every design screen would have to handle it); an allowance number on every edge (changing a setting would change nothing); moving darts with the line (it hides a problem the tailor must see).

**Revisit when:** P2b repairs cut lines and adds free notches, or P3 imports pieces larger than 20 m.

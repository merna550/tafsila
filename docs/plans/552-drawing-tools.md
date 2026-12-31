# Plan: #552 Editor P2a, drawing tools, snapping, guides, layers

Status: **approved by Merna**. Slices A, B and C are built (B and C after the approved board `EditorDraw`); D (the blank sheet) becomes its own issue; internal lines are printed with the match marks in #553. What changed while building is in [Deviations](#deviations).

**References:** boards `EditorPro` (toolbar, browser tabs) and `DrawStyle` (lines, nodes, snap signs) in [`docs/design/pattern-editor/`](../design/pattern-editor/README.md); `EditorStart` for the blank sheet. [ADR-541](../decisions/541-pattern-editor.md), [ADR-548](../decisions/548-pattern-document-core.md), [ADR-549](../decisions/549-pattern-document-storage.md), [decision 550](../decisions/550-editor-screen.md), [decision 575](../decisions/575-editor-saving.md), [document format](../engine/pattern-document.md). Covers FR-EDIT-06 and the rest of FR-EDIT-03 (snapping).

## Approach

1. **The document gets a second version** with two new lists: `lines` (open lines: internal and construction) and `guides`. Layers already exist in it.
2. **Every tool ends in one command.** A half-drawn line lives only in the page (`pen` in the store), so it is never saved and one finished shape is one undo step.
3. **A closed line is a piece, an open one is a line.** The same pen serves polygon, curve and internal line.
4. **Snapping stays one pure function** and learns crossings, guides, and parallel and perpendicular directions.
5. **No new library.** The worker, the exports and the storage keep their shape.

## Slices

| Slice                 | Content                                                                                     | Size | Needs                        |
| --------------------- | ------------------------------------------------------------------------------------------- | ---- | ---------------------------- |
| **A. Core**           | Format 2, commands, shape builders, snapping. Packages only, no screen                      | M    | this plan                    |
| **B. Drawing**        | Polygon, rectangle, circle, curve, internal line, rotate, new piece, name and count         | M    | A, the board `EditorDraw`    |
| **C. Guides, layers** | Guides from the rulers, the Layers tab, locking                                             | M    | A, the board `EditorDraw`    |
| **D. Blank sheet**    | "From scratch" on the start screen, a page for a drawing without a design, finding it again | M    | B; **proposed as own issue** |

One PR per slice. A to C stay `size:L`. D touches the API and the start screen and would make this issue XL, which [WORKFLOW](../WORKFLOW.md) says to split. After A to C, drawing already works inside a pattern that was opened from a design.

**`EditorDraw`, a board to draw and show to Merna before B and C** (the approved boards show the buttons, not these states):

1. A line being drawn: the line to the pointer, its length, the sign for closing the shape.
2. The "next point" fields (length and angle), and the name and count fields of a piece.
3. The Layers tab: eye, lock, name, active layer, new layer.
4. A guide dragged out of a ruler, and a selected guide.

## A. Document format, version 2

```ts
lines:  { id, layerId, pieceId?, nodes: DocumentNode[] /* open, at least 2 */ }[]
guides: { id, axis: "x" | "y", atMm }[]   // on the canvas; "x" is an upright line
```

- With `pieceId` a line is **internal**: its points are in piece coordinates, so it moves and turns with the piece. Without it, it is a **construction** line on the canvas.
- **Why version 2 and not optional fields:** Zod drops unknown keys, so an older open page would delete the new lines in silence. With a new version it refuses the document (`DOCUMENT_TOO_NEW`).
- **Migration 1 → 2:** adds `lines: []`, `guides: []`, and a layer of kind `construction` when there is none. Its id is `construction`, or the first free `construction-2`, … .
- **New refusals:** `DUPLICATE_LINE_ID`, `DUPLICATE_GUIDE_ID`, `LINE_PIECE_MISSING`; `LAYER_MISSING` also covers lines. Points of lines count towards `TOO_MANY_NODES`, and `VALUE_OUT_OF_RANGE` covers internal lines and guides.
- **No SQL migration.** The table stores the document whole and its triggers read only `origin`. A stored version 1 is upgraded when it is read, and written as 2 at the next save.

### Commands

Target of the node commands: `{ pieceId }` or `{ lineId }`.

| Command                                                                   | Effect                                                                                                                              | Cuts the link to the design |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------- |
| `add-piece`, `remove-piece`                                               | A whole piece. Removing also removes its internal lines, and `pairsWith` of notches that point at it (else the document is invalid) | yes                         |
| `set-piece-info`                                                          | Name and count                                                                                                                      | yes                         |
| `rotate-piece`                                                            | `placement.rotationDeg` around the middle of the piece                                                                              | no                          |
| `add-line`, `remove-line`, `move-line`                                    | A whole line                                                                                                                        | no                          |
| `move-node`, `move-handle`, `insert-node`, `remove-node`, `set-node-type` | As today, now also on a line; a line keeps at least 2 nodes                                                                         | pieces yes, lines no        |
| `add-guide`, `move-guide`, `remove-guide`                                 | A guide                                                                                                                             | no                          |
| `add-layer`, `update-layer`, `remove-layer`, `set-layer`                  | Name, visible, locked; put a piece or a line on another layer                                                                       | no                          |

- A line does not cut the link, because it changes no piece. Name and count do: the stored labels are printed until the link is cut, so the paper would otherwise show the old name. `set-piece-info` also replaces the text of the stored `name` label, which `toPatternResult` prefers over the piece name.
- **Locked layer:** `applyCommand` refuses every change of what lies on it, in one place, except `update-layer`. The page says why.
- `remove-layer` moves the content to another layer of the same kind; the last one of a kind cannot be removed.

### A drawn piece

Checked while planning, through the real adapter: a rectangle, a circle and a shape drawn anticlockwise all get a cut line from the engine and pass every check; a shape that crosses itself fails `STRUCT_SELF_INTERSECTION`.

- One edge per side, `kind: "other"`, so each side can have its own allowance at once.
- Grain line: upright through the middle, from the engine's `defaultGrainLine`. Count 1, main fabric, no fold.
- Name "قطعة 1" / "Piece 1", with the next free number. A typed name goes into both languages.
- `placement` is the top left corner of the shape, and nodes are relative to it.
- Refused: fewer than 3 nodes (2 when both sides are curves), or an area below 1 cm².

### Snapping

| Order | Kind                                                              | Sign on `DrawStyle`                | New                |
| ----- | ----------------------------------------------------------------- | ---------------------------------- | ------------------ |
| 1     | Node of a piece or a line                                         | pink square with the place         | lines are new      |
| 2     | Crossing of lines, sides, guides                                  | pink square, "تقاطع"               | yes                |
| 3     | Middle of a straight side                                         | green triangle                     | lines are new      |
| 4     | Parallel or perpendicular to a side, level or upright with a node | orange sign with a long guide line | directions are new |
| 5     | On a guide                                                        | orange sign, the guide lights up   | yes                |
| 6     | Grid                                                              | cross                              | no                 |

- Parallel and perpendicular count from the last point drawn, and refer to the side that ends there. Shift keeps the direction to steps of 45°.
- **Crossings are looked for near the pointer only:** sides whose box is within the radius, then pairs of them. The moved node's own two sides are left out. Two curves that lie on each other make the engine throw; that pair is skipped.
- A hidden layer is not snapped to; a locked one is.

### Files

| File                                                                                       | Change                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/schemas/src/pattern-document.ts` + test                                          | Version 2, line and guide schemas, checks                                                                                                                                                                                |
| `packages/schemas/src/pattern-document-api.ts`                                             | Example document only                                                                                                                                                                                                    |
| `packages/pattern-document/src/migrate.ts` + test                                          | Step 1 → 2. `document-v1.json` stays as the old-file test; add `document-v2.json`                                                                                                                                        |
| `…/src/commands.ts`, `node-edits.ts`, `outline.ts` + tests                                 | New commands. Node edits work on `{ nodes, isClosed }`; `outline.ts` gets the open path beside `nodesToPath`. Split `commands.ts` by target when it grows                                                                |
| `…/src/layers.ts` (create) + test                                                          | Locked and visible lookups. Checked: nothing reads `doc.layers` today                                                                                                                                                    |
| `…/src/shapes.ts` (create) + test                                                          | Rectangle, circle, smooth curve through points, piece from a closed line. Checked: engine blocks return `PieceDraft` and load the drafting code                                                                          |
| `…/src/snap.ts` + test, `snap-crossings.ts` (create)                                       | As above. `SnapQuery.nodeId` becomes optional, `from` (last point) is new                                                                                                                                                |
| `…/src/adapter/from-result.ts`                                                             | Writes version 2 with both layers                                                                                                                                                                                        |
| `…/src/test-support/arb-command.ts`                                                        | The new commands, so the property tests cover them                                                                                                                                                                       |
| `packages/engine/src/drawing.ts` (create), `package.json` exports                          | Entry `@tafsila/engine/drawing` with the existing `intersectSegments` and `defaultGrainLine`. `defaultGrainLine` moves to its own file, because `grain.ts` loads the pipeline. Measured: `intersect.ts` adds 1.9 kB gzip |
| `.dependency-cruiser.cjs`                                                                  | `pattern-document-entry-has-no-engine` also allows that entry and what it loads in `geometry/`                                                                                                                           |
| `packages/test-fixtures/src/pattern-document.ts`, `apps/web/e2e/support/document-store.ts` | Version 2                                                                                                                                                                                                                |
| `packages/api/openapi.json`, `postman/`                                                    | Generated again, for the example                                                                                                                                                                                         |

## B. Drawing tools

| Tool (board)      | Key | How it works                                                                                                                    |
| ----------------- | --- | ------------------------------------------------------------------------------------------------------------------------------- |
| Polygon           | P   | Click sets a corner, press and drag sets a curve point with its handles. Click the first point or press Enter to close: a piece |
| Curve             | B   | Click the points; the curve runs smoothly through them. Enter or double click ends it; closing it makes a piece                 |
| Internal line     | L   | Straight, point by point. Enter or double click ends it                                                                         |
| Rectangle, circle | –   | Drag from corner to corner, or from the middle; the size shows beside it. Shift makes a square                                  |
| Rotate            | –   | Drag around the chosen piece, the angle shows; Shift gives steps of 15°. Also a field in the properties                         |

- A line that **starts on the chosen piece** belongs to it; one that starts on empty canvas is a construction line on the active construction layer.
- While drawing: Backspace or Ctrl+Z removes the last point, Esc gives the shape up. Changing the tool ends an open line of 2 points or more and drops anything else.
- **Exact and by keyboard:** the properties panel shows "next point" with length in cm and angle in degrees; Enter adds it. The arrows move a cross on the canvas by 1 mm (Shift 10 mm) and Space sets the point. New points are read out by `CanvasAnnouncer`.
- "New piece" in the browser and in the Pattern menu picks the polygon tool. Delete removes the chosen piece, line or guide; undo brings it back.
- Look: internal and construction lines use `LINE_STYLES.construction` and the token `draw-construction`. No new weight, dash or colour.
- **Lines are not printed yet.** The PDF has no marks at all today; P2b (#553) adds them to every export at once. Until then the export dialog says so when the drawing has internal lines.
- An empty drawing cannot be exported: the engine's report passes it, so the button is switched off with the reason.

| File                                                                                                     | Change                                                                                                                     |
| -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `model/types.ts`, `tools.ts`, `shortcuts.ts` + tests                                                     | New tools and keys P, B, L. `Selection` becomes a union: piece (node, edge), line (node), guide                            |
| `model/pen.ts` (create) + test                                                                           | Pure state of a shape being drawn: add, drag, step back, finish. Checked: `pattern-viewer` measuring keeps two points only |
| `hooks/use-pen.ts`, `use-shape-drag.ts` (create); `use-canvas-drag.ts`, `use-canvas-tap.ts`              | Presses while a drawing tool is on. They use the same `claim` and `onTap` of `shared/viewport`, which does not change      |
| `hooks/use-editor-store.ts` + test                                                                       | `pen`; `run` returns whether something changed                                                                             |
| `hooks/use-drawing-worker.ts`, `model/editor-state.ts`                                                   | **Must change:** `hasSameLines(asked.get(piece.id)!, …)` breaks on a piece the document did not have when it was opened    |
| `components/canvas/PenLayer.tsx`, `LineLayer.tsx` (create)                                               | The shape being drawn; open lines. `PieceDrawing` needs a finished piece, so neither fits there                            |
| `components/canvas/{CanvasOverlay,NodeLayer,DragMarks,PieceDrawing}.tsx`, `EditorCanvas.tsx`             | Snap sign without a chosen piece (today nothing shows then); nodes of a line; stitch line alone until the worker answers   |
| `components/{PropertiesPanel,NodeProperties}.tsx`, `NextPointFields.tsx`, `PieceInfoFields.tsx` (create) | Fields, built from `CmField`, `PropertyGroup`, `Input` in `FormField`                                                      |
| `hooks/use-editor-menus.ts`, `use-editor-keys.ts`, `components/{PieceBrowser,EditorDialogs}.tsx`         | New piece, delete, list of keys                                                                                            |
| `features/pattern-export/`                                                                               | The two notes above                                                                                                        |
| `apps/web/messages/{ar,en}.json`                                                                         | Texts, with the words of `docs/design/copy.md`                                                                             |

## C. Guides and layers

- **Guide:** drag out of a ruler, or View > Add guide with a number in cm. Move it by dragging or typing; drag it back onto the ruler or press Delete to remove it. View > Guides shows or hides all of them on this device.
- **Layers tab:** the layers with eye, lock, name and what is on them; "New layer"; a choice of the active layer. The properties of a piece or line have a layer field (`Select`).
- **Two ways to hide, on purpose:** the eye of a piece stays a setting of this visit, as today. The eye of a layer is saved with the drawing and can be undone.
- **Hidden is not deleted:** an export prints every piece. The export dialog names the hidden ones first.

| File                                                            | Change                                                                                                                   |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `components/LayerPanel.tsx` (create)                            | Replaces the "Soon" text. Checked: the viewer's layer switches turn line kinds on and off and cannot hold names or locks |
| `components/canvas/GuideLayer.tsx` (create), `CanvasGuides.tsx` | Guides; the rulers take presses (today they let them through)                                                            |
| `hooks/use-guide-drag.ts` (create)                              | New or moved guide, one command at the end                                                                               |
| `hooks/use-canvas-drag.ts`, `model/hit-test.ts`                 | Hidden and locked layers                                                                                                 |

## D. Blank sheet (proposed as its own issue)

- "From scratch" on `/designs/new` opens. Its form asks only for a **name**. The board's sheet size and unit have one value today (open sheet, cm), and the client's measurements as variables are P4 (#558), so these three are left out.
- `POST /api/pattern-documents { document }` already accepts a blank document. The page is `/drawings/[id]/edit` in the group `(editor)`, with the same `EditorWorkspace`; `PatternEditorScreen` keeps the part that belongs to a version.
- Finding it again: in "From one of my designs", next to the designs, with the label "رسم". The list needs one new query, `origin=blank`, on `GET /api/pattern-documents` (the column `origin_kind` exists): schema, repository, both adapters, OpenAPI, Postman, permission tests.
- The card says "Workshop" today; free-hand drawing is free ([ADR-535](../decisions/535-workshop-subscriptions.md)), so its label changes.

## Reuse

`applyCommand`, history, `placement.ts`, `nearestSide`, `sideLengthMm`, `intersectSegments`, `defaultGrainLine`, `finishPiece`, `LINE_STYLES`, `pathData`; `useViewportGestures`, `CanvasAnnouncer`, `CursorReadout`, `CmField`, `PropertyRow`, `ToolIcon`; `Tabs`, `IconButton`, `Tooltip`, `Select`, `Input`, `useToast`; `useAutosave` and the storage of #575 as they are. `rectangle`, `circle`, `curve`, `line`, `polygon` and `rotate` already have icons and words, and the crossing sign is drawn.

## Decisions (the build writes `docs/decisions/552-drawing-tools.md`)

1. Format 2 with `lines` and `guides`, instead of optional fields.
2. Closed is a piece, open is a line; one edge per side, kind "other".
3. Name and count of a piece cut the link to the design; lines, guides, layers and turning do not.
4. The eye of a layer is saved, the eye of a piece is not; hidden pieces are printed, with a note.
5. Internal lines are printed from P2b on.

All five are cheap to change until slice A merges; after that number 1 needs another migration.

**Not here:** fold and other edge kinds, notches, grain direction, text (P2b); flip, copy, the floating bar, darts (P2c); making a piece out of crossing construction lines; the phone.

## Test plan

| Kind                       | Cases                                                                                                                                                                                                                                                     |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit, schema and migration | Version 1 file opens with both layers and exports the same pieces; a taken id `construction` gives `construction-2`; each new refusal; version 3 is refused                                                                                               |
| Unit, shapes               | Rectangle 200 x 300 mm with 1 cm allowance: cut line 220 x 320 mm. Circle r = 100 mm: every point within 0.03 mm of the radius. Curve through (0,0), (100,0), (200,100): handles of the middle point (66.67, -16.67) and (133.33, 16.67)                  |
| Unit, snapping             | Guides x = 200 and y = 225 with the pointer at (201, 224): crossing (200, 225), as on the board. Node beats crossing at the same distance. Two equal curves on each other: no error. From (0,0) after a side at 30°, the pointer near 120°: perpendicular |
| Unit, commands             | Locked layer refuses each command; removing a piece whose notch has a partner leaves a valid document; renaming changes the printed label                                                                                                                 |
| Property                   | 500 random command lists, lines and layers included: the document always passes the schema, undo of everything gives the first one back, input never changes                                                                                              |
| Budget                     | Snapping on the seed dress plus 50 lines and 20 guides: p95 below 4 ms                                                                                                                                                                                    |
| Visual                     | SVG snapshot of a drawn piece with a curve                                                                                                                                                                                                                |
| API integration            | Version 1 row: read, save as 2, restore version 1; another workshop gets 404                                                                                                                                                                              |
| e2e, ar and en             | Draw a piece with a curve, close it, undo and redo, export A4. Keyboard only, with length and angle. Guide from a ruler, snap to a crossing. Lock and hide a layer. Reload: all is there. Tablet: draw with a finger, pinch while drawing                 |

`docs/test-cases/ui/552-drawing-tools.md`:

| ID           | Title                                                                         |
| ------------ | ----------------------------------------------------------------------------- |
| TC-UI-552-01 | Draw a front piece with polygon and curves, print A4, measure it with a ruler |
| TC-UI-552-02 | Curve through five points looks smooth at every zoom                          |
| TC-UI-552-03 | Internal line moves and turns with its piece                                  |
| TC-UI-552-04 | Rectangle and circle by dragging, and to an exact size                        |
| TC-UI-552-05 | Next point by length and angle, keyboard only, Arabic layout                  |
| TC-UI-552-06 | Each snap sign appears where the board says                                   |
| TC-UI-552-07 | Guides: add, move, remove, undo                                               |
| TC-UI-552-08 | Layers: new, rename, hide, lock, move a piece; export names the hidden ones   |
| TC-UI-552-09 | A shape that crosses itself is drawn, reported, and not exported              |
| TC-UI-552-10 | Finger and pen on a tablet                                                    |
| TC-UI-552-11 | A drawing saved before this change opens unchanged                            |

## Docs to update

SRS FR-EDIT-03 and 06; [format page](../engine/pattern-document.md); decision file; `docs/frontend/README.md`; `docs/engine/README.md` (new entry); `docs/CONTEXT_MAP.md`; `docs/backend/tutorials/pattern-documents.md` (version 2); boards README; `docs/design/copy.md` (guide, construction line, layer, polygon); glossary and learning log; status in `CLAUDE.md`.

## Risks

| Risk                                                                | Handling                                                                                           |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| A page left open during the deploy meets a version 2 drawing        | It refuses to open it and keeps the stored one. An old page that saves version 1 is still accepted |
| Crossings are slow on large drawings                                | Only near the pointer; the budget test fails first                                                 |
| A click, a drag and a double click mean different things to the pen | One pure state machine with its own tests; the double click ends the line and adds no second point |
| A finger covers the point being set                                 | The place and length show above the finger, as while dragging a node                               |
| The page grows                                                      | At most 8 kB gzip more than today, measured in the PR                                              |
| P2b and P2c edit the same files                                     | A merges first; #553 and #554 start from it                                                        |

Size: `size:L` for A to C. Build label stays `build:opus`. `needs-interactive`: no.

## Deviations

Slice A:

| Planned                                          | Built                                                                                                                                        | Why                                                                                                                                                    |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| New signs for parallel, perpendicular and guides | They are `align`, with the id of the guide in `guideId`                                                                                      | The board draws them with the same orange sign, and the screen needs no change                                                                         |
| Crossings compare whole sides                    | Curves are cut to their part near the pointer first                                                                                          | Two curves on each other took about 30 ms before the engine gave up                                                                                    |
| Not foreseen                                     | `scripts/check-engine-chunk.mjs` looks for a message of the outline offset instead of "Segment has zero length"                              | The plan lets the editor page load the crossing code, which carries that message. A new dependency rule checks that the entry reaches no drafting code |
| `intersect.ts` adds 1.9 kB gzip                  | Slice A adds 6.0 kB gzip to the editor page (583.1 to 589.1 kB); no other page loads the new chunk                                           | The bundler keeps whole modules that a worker shares with the page. 2 kB of the 8 kB budget are left for B and C                                       |
| Layers in `layers.ts`                            | Lookups in `layers.ts`, edits in `layer-edits.ts`; pieces in `piece-edits.ts`; types in `command-types.ts`; visible paths in `snap-paths.ts` | File size limit, and no circular import                                                                                                                |
| `document-store.ts` of the e2e changes           | Unchanged                                                                                                                                    | It already uses `fromPatternResult`                                                                                                                    |
| Snapping budget of 4 ms                          | 4 ms without coverage, 100 ms with coverage (as `pnpm test` and CI run it)                                                                   | No wall-clock limit below 100 ms in CI ([build procedure](../../.claude/procedures/build.md)). Measured p95: 0.9 ms, with coverage 1.7 ms              |
| `docs/design/copy.md`, boards README             | Not changed                                                                                                                                  | No text or screen yet; they come with B and C                                                                                                          |

Slices B and C:

| Planned                                                       | Built                                                                                | Why                                                                            |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Esc gives the shape up                                        | Esc takes back one point; with nothing drawn it puts the tool away                   | The approved board says "Esc to go back"                                       |
| Changing the tool drops a polygon                             | A polygon of two points or more stays as an open line                                | No work is lost, and one undo removes it                                       |
| Guides shown or hidden "on this device"                       | For one visit, like the grid and snapping                                            | One rule for every switch of the view                                          |
| Lock on every row of the board                                | The cut and stitch lines have only an eye; the row of the sheet picture is not there | The cut line is computed, the stitch line is the piece; pictures come with P3a |
| Pink for guides, as on the board                              | The token `draw-snap-point`; alignment keeps its orange token                        | Tokens of decision 550 passed the contrast rules                               |
| `model/pen.ts`, `use-pen.ts`, `use-shape-drag.ts`, `PenLayer` | `model/sketch.ts`, `sketch-place.ts`, `use-sketch-gestures.ts`, `SketchLayer`        | One state for every drawing tool; a rectangle is not drawn with a pen          |
| `use-guide-drag.ts`                                           | `use-ruler-drag.ts` for a new guide; `use-canvas-drag.ts` moves it                   | A new guide starts on the ruler, outside the canvas                            |
| Not foreseen                                                  | "Draw" on the phone toolbar, and buttons for Enter and Escape under a finger         | A phone has no keys                                                            |
| Not foreseen                                                  | A checkbox that leaves hidden pieces out of the export                               | The board says hiding changes the print only when that is asked for            |

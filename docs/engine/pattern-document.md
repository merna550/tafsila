# Pattern document format (version 2)

The format the pattern editor saves ([ADR-541](../decisions/541-pattern-editor.md), [ADR-548](../decisions/548-pattern-document-core.md), stored by [ADR-549](../decisions/549-pattern-document-storage.md)). The Zod schema is `packages/schemas/src/pattern-document.ts`; opening, commands and history are in `packages/pattern-document`, and the way to and from the engine is its entry `@tafsila/pattern-document/adapter` (workers and server only, because it loads the engine). It is stored by `/api/pattern-documents` ([tutorial](../backend/tutorials/pattern-documents.md)); the editor screen opens and edits it ([decision 550](../decisions/550-editor-screen.md)) and saves it ([decision 575](../decisions/575-editor-saving.md)). Version 2 adds lines and guides ([decision 552](../decisions/552-drawing-tools.md)).

## Shape

```ts
{
  format: "tafsila.pattern-document", schemaVersion: 2, unit: "mm",
  title, category?, sizeLabel,
  origin: { kind: "blank" }
        | { kind: "engine", versionId?, engineVersion, createdFrom, detached: boolean }
        | { kind: "import", fileType: "svg" | "dxf" | "pdf", scale }
        | { kind: "photo", referenceId },
  settings: { seamAllowanceMm: Record<EdgeKind, number> },
  variables: { id, name, valueMm, source?, expression? }[],
  layers: { id, name, visible, locked, kind: "pieces" | "construction" | "reference" }[],
  references: { id, layerId, assetId, widthPx, heightPx, opacity,
                calibration?: { points: { px, mm }[], imageToMm: number[9] } }[],
  pieces: {
    id, layerId, name, cut, placement: { x, y, rotationDeg },
    nodes: { id, at, in?, out?, type: "corner" | "smooth" | "symmetric" }[],
    edges: { id, fromNode, toNode, kind?, seamAllowanceMm?, pairsWith? }[],
    notches: { id, edgeId, from: "start" | "end", atMm, marks, pairsWith }[],
    grainLine, darts, marks, labels, bodyLines, sleeveCap?
  }[],
  lines: { id, layerId, pieceId?, nodes }[],     // open, at least 2 nodes
  guides: { id, axis: "x" | "y", atMm }[]        // "x" is an upright line
}
```

`name`, `cut`, `grainLine`, `darts`, `marks`, `labels`, `bodyLines`, `sleeveCap` and `pairsWith` reuse the schemas of `packages/schemas/src/pattern.ts`.

## Rules

| Rule                                                                                                              | Reason                                                                                |
| ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Lengths are stored in mm; the user sees and types cm                                                              | The engine, the tolerances and the exports are in mm                                  |
| `nodes` is the closed stitch line in drawing order; a side with no handles is straight                            | One outline, no separate segment list                                                 |
| `in` and `out` are absolute positions                                                                             | Relative ones add rounding, and an unedited pattern must come back identical (NFR-08) |
| Edges and notches point at ids, never at positions in a list                                                      | Adding a node moves nothing else                                                      |
| The cut line is not stored                                                                                        | It always follows from the stitch line and the allowances                             |
| An edge without `seamAllowanceMm` uses the value of its kind in `settings`                                        | One change updates the whole pattern                                                  |
| `detached` turns true at the first geometry edit                                                                  | The design no longer describes the drawing                                            |
| A line with `pieceId` is internal, in piece coordinates; without it, it is a construction line on the canvas      | An internal line moves and turns with its piece                                       |
| Pieces lie on layers of kind `pieces`, lines on layers of kind `construction` (kept by the commands, not checked) | Hiding or locking one kind does not touch the other                                   |
| Every piece is exported, also from a hidden layer; lines and guides are not exported                              | Internal lines are printed from #553 on                                               |
| `variables[].expression` is reserved and ignored                                                                  | P4 decides the language                                                               |

`category` may be `other`, for a garment the engine does not draft. An edge may cross the first node of the outline.

A document is refused when it breaks a rule. `openPatternDocument` throws `PatternDocumentError` with the code `DOCUMENT_INVALID` and one of these per problem in `issues`:

| Code                                                                                                                                                  | Meaning                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DUPLICATE_NODE_ID`, `DUPLICATE_EDGE_ID`, `DUPLICATE_NOTCH_ID`, `DUPLICATE_PIECE_ID`, `DUPLICATE_LAYER_ID`, `DUPLICATE_LINE_ID`, `DUPLICATE_GUIDE_ID` | An id is used twice. A notch id may repeat on another edge, as in engine patterns                                                                            |
| `EDGE_NODE_MISSING`, `NOTCH_EDGE_MISSING`, `LAYER_MISSING`, `LINE_PIECE_MISSING`                                                                      | A reference points at nothing                                                                                                                                |
| `EDGES_OVERLAP`, `NOTCH_PARTNER_MISSING`                                                                                                              | The engine cannot finish such a piece. A **seam** whose partner is missing is allowed: `SEAM_MATCH_BROKEN_REF` reports it                                    |
| `PIECE_ID_INVALID`                                                                                                                                    | A piece id holds `/`, which separates piece and edge in references                                                                                           |
| `TOO_MANY_NODES`                                                                                                                                      | Over 20,000 in pieces and lines together, against hostile files                                                                                              |
| `VALUE_OUT_OF_RANGE`                                                                                                                                  | A number in a piece, an internal line, a guide or a setting is above 20,000 mm (20 m); the place of a piece and of a construction line on the canvas is free |

## Versions

Every reader goes through `openPatternDocument`, which upgrades an older document step by step and then checks the schema. A version newer than the app, or an unknown one, is refused (`DOCUMENT_TOO_NEW`, `DOCUMENT_VERSION_UNKNOWN`) and the file is left as it is.

| From | To  | What the upgrade does                                                                                                                            |
| ---- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | 2   | Adds `lines: []`, `guides: []`, and a layer of kind `construction` when there is none (id `construction`, or the first free `construction-2`, …) |

A stored document keeps its old version until the next save; there is no SQL migration. `src/test-support/document-v1.json` and `document-v2.json` are frozen files that prove this.

## Path to the exports

`toPatternResult(document)` turns nodes into segments, runs the engine's own allowance and notch steps (`finishDrawing` in `@tafsila/engine/finishing`), and returns a `PatternResult` with an empty `sewingOrder` and a hash of the document as `createdFrom`. Only checks that need no `DesignSpec` run: closed outline, self-crossing, allowance, grain, name, quantity, seam match, notches and darts. `finishPiece(document, pieceId)` does the same for one piece while a node moves. `fromPatternResult(result, { title })` is the way back.

- **It never throws for a valid document.** A problem is a check with status `fail`, and an exporter must look at `validation.status`. When the engine finds no cut line, the piece carries its stitch line as cut line and `STRUCT_MISSING_SA` fails.
- **A notch keeps its distance from the start of its edge.** When that start moves, the notch slides with it, even if it marks a dart that stays; no check reports this.
- **Marks that no longer fit are reported:** `NOTCH_OFF_EDGE`, `DART_OFF_EDGE`, `DART_APEX_OUTSIDE`.
- **Identical until edited** means: same pieces, edges, notches and failing checks; every coordinate within 1e-9 mm; printed SVG numbers within 0.01 mm; all for the same engine version.
- **Allowances:** opening a pattern sets each kind to the value most of its edges use; only other edges keep a number.
- **Labels** are printed as stored until the first geometry edit, then placed again with the stored name and size text.

## Commands

Each edit is plain data, `{ type, payload }`, applied by a pure function: `move-piece`, `move-node`, `move-handle`, `insert-node`, `remove-node`, `set-node-type`, `set-edge-allowance`, and those below. One drag and one finished shape is one command. The history keeps 200 entries. A command that is impossible or changes nothing returns the same document and is not recorded. Setting a node to `smooth` or `symmetric` lines up its handles at once; a change of the nodes of a piece detaches an engine document.

| Command                                                   | What it does                                                                                              | Detaches |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | -------- |
| `add-piece`, `remove-piece`                               | A whole piece. Its internal lines go with it, and notches that pair with it lose their partner            | yes      |
| `set-piece-info`                                          | Name (also on the stored name label) and count                                                            | yes      |
| `rotate-piece`                                            | Turns the placement around the middle of the piece                                                        | no       |
| `add-line`, `remove-line`, `move-line`                    | An open line                                                                                              | no       |
| the five node commands with `lineId` instead of `pieceId` | The same edits on an open line, which keeps at least 2 nodes                                              | no       |
| `add-guide`, `move-guide`, `remove-guide`                 | A guide                                                                                                   | no       |
| `add-layer`, `update-layer`, `remove-layer`, `set-layer`  | Layers. What lies on a removed one goes to the first unlocked layer of its kind; the last of a kind stays | no       |

**Locked layer.** `applyCommand` refuses every command that changes something on it, except `update-layer`. `isLocked(document, command)` tells the page why nothing happened.

**Drawn shapes.** `rectangleNodes`, `circleNodes` and `smoothNodes` give nodes on the canvas; `pieceFromNodes(document, nodes, layerId)` makes the piece for `add-piece`: one edge of kind `other` per side, an upright grain line through the middle, the next free number in its name, or `null` below 1 cm². A shape that crosses itself is accepted, and `STRUCT_SELF_INTERSECTION` reports it.

## Placement, snapping and lines

- **Placement.** `fromPatternResult` puts the pieces in rows with `layoutSheet`, by their cut-line box, so none covers another. `pieceToCanvas` and `canvasToPiece` turn a point between the piece and the canvas; rulers, typed places and snapping are on the canvas.
- **`snapPoint(document, input)`** gives the place a dragged or drawn point jumps to, or `null` when nothing is near. The order decides, not the distance: node, crossing (of sides, lines and guides), middle of a straight side, alignment or direction, guide, grid. With `from`, the last point drawn, it also offers parallel and perpendicular to the side that ends there. It leaves out hidden pieces and layers, the node itself and its neighbours. `lockDirection` keeps steps of 45° (Shift).
- **`nearestSide(piece, at)`** names the side under a point and the place on it, for adding a node; `sideLengthMm(segment)` is its length.
- **A side without length** (a node exactly on its neighbour) is drawn as nothing: `buildScenePiece` and the exports skip it.

## Import of an SVG file

`@tafsila/pattern-document/import` (issue #551, [decision 551](../decisions/551-svg-import.md)) turns the plain data of a parsed file into a document. It runs in the editor worker; the page loads only the limits, codes and types, which are in the main entry.

1. `readSvgDrawing(data)` applies every `transform` and the size of the file, joins open lines whose ends touch, and returns the possible pieces in mm with what was left out. A closed line inside another one with at least 60% of its area is the inner line of the same piece. In our own exports the ids `piece-<id>-stitch` are used and nothing is guessed.
2. `makeImportDocument(choice)` takes the title, the corrected size, the chosen pieces and the answer about the allowance. With an allowance it works the stitch line out inwards, runs the engine's own allowance step outwards again, and refuses the piece when the result is over 0.1 mm from the line of the file (`refused`: `NO_STITCH_LINE` or `CUT_LINE_MOVED`).

- **What a piece gets:** ids of ours (`p1`, `n0`, `e0`), one edge between each two corners (a turn of more than 20 degrees), quantity 1, a vertical grain line, and a place relative to the first piece as in the file. Coordinates are kept to 0.0001 mm.
- **Sizes:** `origin.scale` is the mm of one unit of the file after the correction.
- **Errors** are `ImportError` with a code only ([errors](../errors.md)). A shape that cannot be read exactly is counted in `leftOut.unreadable`.
- **Limits** are in `src/import/limits.ts`.

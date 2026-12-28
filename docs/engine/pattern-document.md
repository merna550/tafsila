# Pattern document format (version 1)

The format the pattern editor will save ([ADR-541](../decisions/541-pattern-editor.md)). **Not in the code yet:** the Zod schema is `packages/schemas/src/pattern-document.ts` on the branch `prototype/541-pattern-editor` and reaches `main` in phase P1a. This page is the contract that phase implements.

## Shape

```ts
{
  format: "tafsila.pattern-document", schemaVersion: 1, unit: "mm",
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
  }[]
}
```

`name`, `cut`, `grainLine`, `darts`, `marks`, `labels`, `bodyLines`, `sleeveCap` and `pairsWith` reuse the schemas of `packages/schemas/src/pattern.ts`.

## Rules

| Rule                                                                                   | Reason                                                                                |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Lengths are stored in mm; the user sees and types cm                                   | The engine, the tolerances and the exports are in mm                                  |
| `nodes` is the closed stitch line in drawing order; a side with no handles is straight | One outline, no separate segment list                                                 |
| `in` and `out` are absolute positions                                                  | Relative ones add rounding, and an unedited pattern must come back identical (NFR-08) |
| Edges and notches point at ids, never at positions in a list                           | Adding a node moves nothing else                                                      |
| The cut line is not stored                                                             | It always follows from the stitch line and the allowances                             |
| An edge without `seamAllowanceMm` uses the value of its kind in `settings`             | One change updates the whole pattern                                                  |
| `detached` turns true at the first geometry edit                                       | The design no longer describes the drawing                                            |
| `variables[].expression` is reserved and ignored                                       | P4 decides the language                                                               |

A document is refused with a code when it breaks a rule: `DUPLICATE_NODE_ID`, `DUPLICATE_PIECE_ID`, `EDGE_NODE_MISSING`, `NOTCH_EDGE_MISSING`, `LAYER_MISSING`, `TOO_MANY_NODES` (over 20,000, against hostile files).

## Versions

Every reader goes through one function that upgrades an older document step by step and then checks the schema. A version newer than the app, or an unknown one, is refused (`DOCUMENT_TOO_NEW`, `DOCUMENT_VERSION_UNKNOWN`) and the file is left as it is.

## Path to the exports

`toPatternResult(document)` turns nodes into segments, runs the engine's own allowance and notch steps, and returns a `PatternResult` with an empty `sewingOrder` and a hash of the document as `createdFrom`. Only checks that need no `DesignSpec` run: closed outline, self-crossing, allowance, grain, name, quantity, seam match, notches and dart legs. `fromPatternResult(result)` is the way back.

## Commands

Each edit is plain data, `{ type, payload }`, applied by a pure function: `move-node`, `move-handle`, `insert-node`, `remove-node`, `set-node-type`, `set-edge-allowance`. One drag is one command. The history keeps 200 entries.

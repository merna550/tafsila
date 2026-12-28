# Plan #541: Spike for the pattern editor stack, document format and prototype

plan:opus · build:opus · size L (unchanged, built in two stages) · part of #540 · NFR-01, NFR-02, NFR-06, NFR-07, NFR-08, FR-EXP-01..04 · fixed by ADR-002 (AI never draws), ADR-022 (free tiers), ADR-124 (geometry kit), ADR-243 (no geometry on the main thread), ADR-244 (Zustand for the editor), ADR-289 (export in its own worker)

### Approach

Two outputs, on two branches:

1. **Prototype**, on `prototype/541-pattern-editor`, never merged. A dev-only page `/{locale}/dev/pattern-editor` (404 in production, like `dev/pattern-viewer`) with node editing, seam allowance and a calibrated photo measurement. No PR: `pr-link.yml` adds `Closes #541` to any PR whose branch starts with `spike/541-`, hence the `prototype/` name.
2. **ADR and docs**, on `spike/541-editor-adr`, a normal PR with `Closes #541`. No editor code and no new dependency reaches `main`.

**Main direction to prove or disprove:** we already own most of the geometry. The new part is a document model plus an adapter that ends in `PatternResult`, so PDF, SVG, projector, nesting and direct-cut need few or no changes.

### What I checked while planning

- **Offset exists.** `offsetPath` (`packages/engine/src/geometry/offset.ts`) keeps Béziers, takes one distance per segment and closes hem corners. I ran it on hand-drawn shapes:

  | Shape                                           | Allowance    | Result                                                    |
  | ----------------------------------------------- | ------------ | --------------------------------------------------------- |
  | S curve; straight line with handles on its ends | 10 mm        | correct                                                   |
  | Tight concave U, 12 mm wide                     | 10 and 15 mm | returns a cut line with **2 self-crossings and no error** |
  | Slot 10 mm wide, 60 mm deep                     | 10 mm        | throws `GEOMETRY_DEGENERATE_SEGMENT`                      |

  So the open question is cleaning up loops on free-hand shapes, not offsetting itself.

- **Real sizes.** Four fixture patterns, size M: 4 to 15 pieces, 22 to 104 stitch segments, 48 to 568 cut segments. 300 nodes is a realistic pattern; 2000 is a stress case.
- **Export already takes the right input.** `buildA4Pdf(result, scene, meta, options)` needs only a `PatternResult` and its scene. The export worker is what assumes `spec + measurements` (`ExportRequest.input`), so P1 changes the worker, not `packages/export`.
- **Existing gap.** `PatternScene` has no `marks`, so the PDF omits pleat, gather, button and buttonhole marks that the SVG export prints. The editor needs them; this deserves its own bug.
- **`services/sim` is only a Dockerfile** for v2. There is no Python code to compare with, and no free host for it (ADR-022).
- **`meta.category`** allows only dress, skirt and blouse, so hand-drawn trousers have no valid value today.

### Document format to prototype (`patternDocumentSchema`, Zod)

```ts
{
  format: "tafsila.pattern-document", schemaVersion: 1, unit: "mm",
  title, category?, sizeLabel,
  origin: { kind: "blank" }
        | { kind: "engine", versionId, engineVersion, createdFrom, detached: boolean }
        | { kind: "import", fileType: "svg" | "dxf" | "pdf", scale }
        | { kind: "photo", referenceId },
  settings: { seamAllowanceMm: Record<PieceEdgeKind, number> },
  variables: { id, name, valueMm, source?: MeasurementKey, expression?: string }[],
  layers: { id, name, visible, locked, kind: "pieces" | "construction" | "reference" }[],
  references: { id, layerId, assetId, widthPx, heightPx, opacity,
                calibration?: { points: { px, mm }[], imageToMm: number[9] } }[],
  pieces: {
    id, layerId, name, cut, placement: { x, y, rotationDeg },
    nodes: { id, at, in?, out?, type: "corner" | "smooth" | "symmetric" }[],   // closed stitch line
    edges: { id, fromNode, toNode, kind, seamAllowanceMm?, pairsWith? }[],
    notches: { id, edgeId, from: "start" | "end", atMm, marks }[],
    grainLine, darts, marks, labels, bodyLines, sleeveCap?
  }[]
}
```

| Choice                                                                                                     | Reason                                                                                                                                                |
| ---------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Stored in mm, shown and typed in cm**                                                                    | The epic says cm. `PatternResult`, every tolerance and the export are in mm; cm in storage means a conversion at each border. Users only ever see cm. |
| **Nodes with stable ids; edges point at node ids**                                                         | `Edge.fromSegment/toSegment` are indexes. Inserting one node would silently move every seam, notch and allowance after it.                            |
| **Absolute handle positions**                                                                              | Relative handles add rounding, so an unedited engine pattern would not come back identical (NFR-08).                                                  |
| **The cut line is never stored**                                                                           | Always derived from the stitch line and the allowances, so the two cannot disagree.                                                                   |
| **Reuse `pattern.ts` parts** (`pointSchema`, `labelSchema`, `markSchema`, `dartSchema`, `cut`, edge kinds) | One definition of each part.                                                                                                                          |
| **`schemaVersion` and a `migrate` function from day one**                                                  | Saved documents must open after the format changes.                                                                                                   |
| `variables[].expression` is reserved and unused                                                            | P4 decides the language.                                                                                                                              |

**Adapter `toPatternResult(document)`:** nodes to segments → `PieceDraft` → the engine's own `withSeamAllowance`, notch, grain and label steps → `completePiece`. Per-edge allowances go through the existing `perEdgeMm["piece/edge"]`. `sewingOrder` is empty, `createdFrom` is a hash of the document. Only rules that need no `DesignSpec` run: closed outline, self-crossing, seam allowance, grain, name, quantity, seam match, notches, dart legs. **`fromPatternResult(result)`** is the reverse.

### Stage 1: canvas, document, seam allowance

Decision rules are fixed here, before measuring.

1. **Document, commands, adapter.** Commands are plain data (`{ type, payload }`) applied by a pure reducer. A history entry keeps the command and the document before and after it (unchanged parts are shared, so undo is a pointer swap). One drag is one entry. Compare by hand with `zundo` and Immer patches; adopt either only if it replaces more code than it adds.
2. **Canvas.** Build the same scene three times: SVG in React, Konva, PixiJS. Fabric.js is a desk comparison only (same class as Konva).
   - Scenes: 300, 1000 and 2000 nodes, all nodes visible.
   - Measure p95 frame time for a node drag, pan and zoom; first render; gzip size. Headless Chromium, main thread, 4x CPU slowdown.
   - Check by hand: keyboard access to nodes, screen-reader names, Arabic labels, two-finger pinch, pen (`pointerType`, coalesced events), 44 px touch targets.
   - During a drag, SVG changes the DOM through a ref once per frame and writes the store on release.
   - **Rule: SVG in React unless** its p95 is over 16.7 ms at 300 nodes or over 33 ms at 2000, **and** another option at least halves it. Headless Chromium has no GPU, so Pixi's numbers are pessimistic; the ADR says so.
3. **Seam allowance.** One set of 12 shapes: the 4 above, a star, a dart opening, a sleeve cap, a neckline, a near-cusp curve, a hem corner, mixed allowances, a clockwise path.
   - Candidates: (a) `offsetPath` plus a loop clean-up built on `selfIntersections`; (b) Clipper2; (c) `paperjs-offset`; (d) `bezier-js`.
   - Correct means closed, no self-crossing, within 0.1 mm of the true distance, curves kept, and different allowances per edge.
   - **Rule: (a) unless** it fails 2 or more shapes that another candidate gets right. If so, Clipper2 cleans up only the failing piece, and the ADR states how curves are rebuilt from its polygons.
4. **Where it runs.** Offset, lengths and crossings run in an editor worker, latest request wins. The page only builds path strings and moves points, as ADR-243 requires. Target: allowance redrawn within 50 ms of a drag step.
5. **Export proof.** Seed dress → document → move one node → `PatternResult` → unchanged `buildA4Pdf`, with the 100 mm square measured back.

**Checkpoint:** push the branch, comment the numbers on #541, continue in a fresh session.

### Stage 2: photo, import, ADR

6. **Calibration.** Own 3x3 homography from four clicked corners of a known rectangle (about 60 lines, no library); the photo is shown corrected with CSS `matrix3d`. A two-point scale covers flat scans.
   - Test on synthetic photos: an engine piece drawn with a known perspective, noise and 1 px click error, so the true lengths are known.
   - Compare an A4 sheet beside the piece with a rectangle around the whole piece. A small reference magnifies click errors far from it; the spike says how much.
   - Target: 2 mm over 50 cm. If A4 misses it, the ADR says what the user must place in the photo.
   - Lens distortion is not corrected; the ADR records it as a limit.
7. **Measuring on the photo.** Two points, or points along a curve, with a label in cm.
8. **Contour extraction.** Own threshold, border following and simplification in a worker, against OpenCV.js.
   - Measure gzip size, load time, run time on 12 MP, and largest error on the synthetic photos.
   - **Rule: own code unless** its error is over 2 mm and OpenCV.js is at least twice as good. OpenCV.js may then load only when the user presses "trace".
   - The Python route is argued on paper: it needs a paid host, so not before the beta.
9. **Import**, one round trip per format, using files we make ourselves:
   - SVG: our own `renderPrintSheet` output, `DOMParser` + `svgpath`. File markup is never put in the page.
   - DXF: a hand-written file with lines, a bulged polyline, a spline and a block; `dxf-parser` against `dxf`. Units from `$INSUNITS`. AAMA layer numbers are checked against the published standard.
   - PDF: our own A0 PDF read with `pdfjs-dist`, with the 100 mm square measured back.
   - DXF export: desk choice between a small own writer and `@tarikjabiri/dxf`.
10. **Write the ADR, the phase issues and the docs.**

### Candidates (npm registry, 2026-12-28)

| Use      | Package                                                                 | Licence    | Note                      |
| -------- | ----------------------------------------------------------------------- | ---------- | ------------------------- |
| Canvas   | `konva` 10.14.0, `react-konva` 19.3.2, `pixi.js` 8.24.0, `fabric` 7.4.0 | MIT        |                           |
| Paths    | `paper` 0.17.1, `paperjs-offset` 2.2.2                                  | MIT        |                           |
| Paths    | `bezier-js` 6.1.4                                                       | MIT        | last publish 2023         |
| Clean-up | `clipper2-ts` 3.0.1, `clipper2-wasm` 0.4.0                              | BSL-1.0    | permissive; polygons only |
| Photo    | `@techstark/opencv-js` 5.0.0-release.1                                  | Apache-2.0 | about 14 MB unpacked      |
| Import   | `svgpath` 2.8.0, `dxf` 5.3.1                                            | MIT        |                           |
| Import   | `dxf-parser` 1.1.2                                                      | MIT        | last publish 2022         |
| Import   | `pdfjs-dist` 6.5.438                                                    | Apache-2.0 |                           |

All are free and allowed in a closed product. The build pins exact versions, re-checks the licence file inside each package, and rejects any GPL or AGPL code, Valentina and Seamly2D code included (ideas only).

**Size budget:** editor page code at most 60 kB gzip over the shared shell, on its own route; geometry, PDF reading and tracing only in workers, on demand.

### Files

**ADR PR (merged):**

- Create `docs/decisions/541-pattern-editor.md`: choices, numbers, rejected options with reasons, format, limits, "revisit when". ADR-244 covers the design picker's store, not this.
- Create `docs/plans/541-pattern-editor.md` (copy of this plan) and `docs/handbook/learning-log/541-pattern-editor-spike.md`.
- Create `docs/test-cases/ui/541-pattern-editor-spike.md` with the cases below.
- Change `docs/SRS.md`: new §4.18 "Pattern editor (EDIT)" with FR-EDIT ids per capability, each marked with its phase; FR-EXP-04 gets a pointer.
- Change `docs/ARCHITECTURE.md` (planned editor package and worker), `docs/CONTEXT_MAP.md` (editor row), `docs/handbook/glossary.md` (node, handle, homography, offset clean-up), `CLAUDE.md` status.

**Prototype branch (not merged):**

- Create `packages/schemas/src/pattern-document.ts`. Checked: `pattern.ts` is engine output with index-based edges and a stored cut line; it cannot be edited safely.
- Create `packages/pattern-document/` (commands, history, `from-pattern-result`, `to-pattern-result`, homography). Checked: the engine is `DesignSpec`-driven and `packages/utils` has no document model. The adapter has its own entry so the page never loads the engine.
- Change `packages/engine/package.json`: a `./finishing` entry exporting the existing finishing steps, `completePiece` and label placement. They exist but are not public.
- Create `apps/web/src/shared/pattern-editor/` (worker, protocol, client), modelled on `shared/pattern-preview`. Checked: that worker accepts only spec and measurements.
- Create `apps/web/src/features/pattern-editor/` and `apps/web/src/app/[locale]/dev/pattern-editor/page.tsx`. Checked: `pattern-viewer` is read-only and controlled by props; turning it into an editor would bend it.
- Create `apps/web/e2e/pattern-editor-spike.spec.ts` and `scripts/spike-editor-bench.mjs`.

No migration, no API change and no new table. The ADR only sketches storage for P1: new document and document-version tables beside `pattern_versions`, which stores engine inputs and stays immutable.

### Reuse

- Geometry: `offsetPath`, `selfIntersections`, `splitSegmentAt`, `pathLength`, `closestPointOnPolyline`, `mirrorAcross`, `samplePath` from `@tafsila/engine/geometry`, in the worker only.
- Allowance and labels: `withSeamAllowance`, `notchStep`, `grainStep`, `placeLabelsStep`, `completePiece`.
- Zoom, pan, pinch: maths of `pattern-viewer/model/viewport.ts` and `use-viewport-gestures.ts`. On the branch they are imported; P1 moves them to a shared place, since a feature may not import another feature's internals.
- Drawing and export: `buildPatternScene`, `buildA4Pdf`, `buildA0Pdf`, `renderPrintSheet`.
- UI: `IconButton`, `SegmentedControl`, `Input`, `Sheet`, `Tooltip` from `packages/ui`; text from `messages/{ar,en}.json`.

### Test plan (on the prototype branch)

- **Property:** for every fixture pattern in S, M and XXL, `toPatternResult(fromPatternResult(r))` gives the same stitch path exactly and the same cut path within 0.01 mm.
- **Property:** any 50 random commands then 50 undos give the starting document; redo gives the end; every state passes the schema.
- **Unit:** inserting a node inside an edge keeps edge ids, allowances, notches and total length (within 0.01 mm). The 12 offset shapes. Homography: a known perspective is recovered within 0.01 mm with exact clicks.
- **Unit:** an unknown `schemaVersion`, an edge naming a missing node and an open outline are refused with a clear error.
- **e2e (ar and en):** drag a node and the cut line follows; undo and redo; keyboard arrows move a node 1 mm; calibrate the sample photo and read a known length.
- **Bench:** the tables for the ADR, repeatable with one command.
- **ADR PR:** `pnpm quality && pnpm test && pnpm docs:check`.

Manual cases (draft):

| ID           | Case                                                         | Expected                                      |
| ------------ | ------------------------------------------------------------ | --------------------------------------------- |
| TC-UI-541-01 | Move a node with mouse, finger and pen                       | Follows the pointer; page does not scroll     |
| TC-UI-541-02 | Set one edge to 3 cm, the rest 1.5 cm                        | Only that edge's cut line moves out           |
| TC-UI-541-03 | Undo 10 steps, redo 10                                       | Same drawing as before                        |
| TC-UI-541-04 | Print the edited piece on A4                                 | 10 cm square measures 10 cm                   |
| TC-UI-541-05 | Photo of a paper piece, mark 4 corners, measure a known line | Within 2 mm over 50 cm, or the error is noted |
| TC-UI-541-06 | Repeat 01 and 03 in Arabic                                   | Buttons mirrored, drawing not mirrored        |

### Phases to propose

Written in full in the ADR and as a comment on #540. The issues are created after Merna approves them, and each screen is shown to her as a canvas board before it is built.

| Phase | Content                                                                                     | Depends on |
| ----- | ------------------------------------------------------------------------------------------- | ---------- |
| P1a   | Document schema, package, adapter, migrations of the format                                 | spike      |
| P1b   | Storage, versions, autosave (tables, RLS, API)                                              | P1a        |
| P1c   | Editor screen: open an engine pattern, move nodes, undo and redo, export through the worker | P1a, board |
| P1d   | SVG import                                                                                  | P1c        |
| P2a   | Drafting tools, snapping, guides, layers                                                    | P1c        |
| P2b   | Seam allowance clean-up, notches, grain, marks (with the PDF marks gap)                     | P1c        |
| P2c   | Darts, mirror, slash-and-spread                                                             | P2a        |
| P2d   | DXF and PDF import, DXF export                                                              | P1d        |
| P3a   | Photo layer, calibration, measuring                                                         | P1c        |
| P3b   | Tracing                                                                                     | P3a        |
| P4    | Variables from client measurements                                                          | P2         |
| P5    | Size grading                                                                                | P4         |

Undo moves from P2 (in the epic) to P1: node editing without undo is not usable, and history is part of the document model. Free and paid limits follow #535.

### Decisions (written by the build in ADR-541)

Mm in storage and cm on screen; nodes with ids; cut line always derived; document separate from `DesignSpec`, with an engine document marked `detached` at its first edit; undo in P1; the four decision rules above. For `meta.category`, the ADR proposes adding `other` in P1a after listing every consumer.

No `needs:decision`: nothing is irreversible before users save documents, and the format carries a version.

### Risks

| Risk                                                                | Handling                                                                                                                                        |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| The spike grows into the product                                    | Dev page only, no storage, no login. Each stage is one build session; a track that overruns is recorded as "not measured" and its rule decides. |
| Running downloaded libraries is refused, as with SVGnest in ADR-313 | Install as normal pinned dependencies on the branch. If still refused, record it; do not work around it.                                        |
| Headless numbers differ from a real phone                           | The ADR names the machine; TC-UI-541-01 on a real phone and tablet confirms. Safari is not available here.                                      |
| Synthetic photos are kinder than real ones                          | TC-UI-541-05 with a real photo. Any photo from Merna stays out of the repository.                                                               |
| Imported files are hostile                                          | Size and node limits; parse to data only; no file markup in the page. P1d carries the security review.                                          |

### Labels and needs

Size L, `plan:opus` and `build:opus` stay (geometry and measured trade-offs). `node scripts/needs-interactive.mjs` on the files: `no`. `status:plan-review` stays until Merna approves.

**Needs from Merna:**

1. Approval of this plan, by setting `status:ready`.
2. Optional: one photo of a paper piece with an A4 sheet beside it, plus two or three lengths she measured by hand. The build does not wait for it.

## Deviations

- **Branch of the ADR PR** is `spike/541-editor` (name given by the coordinator), not `spike/541-editor-adr`.
- **Format page added:** `docs/engine/pattern-document.md` holds the format, so `main` has the contract although the schema code stays on the prototype branch.
- **Extra calibration option:** two loose A4 sheets, because one sheet missed the 2 mm target and a rectangle around a large piece is hard to make at home.
- **Bench command** is `packages/pattern-document/spike/canvas/run.mjs`, beside the other benches, instead of `scripts/spike-editor-bench.mjs`.
- **Prototype code is outside lint:** the branch ignores its own spike folders in `eslint.config.mjs`. It is never merged.
- **Not done:** measuring along a curve on the photo (two points only; it is the existing `pathLength` and comes in P3a), pen and Safari checks, a real photo, and the DXF layer check against the paid standard. The ADR lists them as limits.

# Plan: #548 Editor P1a, pattern document core

Based on [ADR-541](../decisions/541-pattern-editor.md), the [format page](../engine/pattern-document.md) and the branch `prototype/541-pattern-editor` (`PROTO` below). The prototype is a reference: its code skipped lint and is rewritten to the standards, not merged. Covers FR-EDIT-01 and the engine half of FR-EDIT-02. **No screen, table or endpoint**: those are P1b (#549) and P1c (#550), so no board is needed here.

## What I measured while planning

I ran the prototype adapter over every design fixture and the whole size matrix (44 designs x 25 sizes = 1100 patterns, 7996 pieces), with the engine's own offset only. The spike had tried 12.

| Finding                                                                                                                                                                                                                               | Consequence for the build                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1099 of 1100 give the same SVG text, after a JSON round trip. One (`shirtCollarBlouse`, `pear`) differs in one number: `212.13` became `212.12`. The engine leaves gaps up to 8e-12 mm between segments and a node keeps one position | "Identical" is defined as: same pieces, edges, notches and failing checks; every coordinate within 1e-9 mm; printed SVG numbers within 0.01 mm. The format page says "identical" today and is corrected |
| `toPatternResult` takes 14 ms p95, 30 ms at most                                                                                                                                                                                      | Fine in a worker                                                                                                                                                                                        |
| 1400 of 5050 dart legs opening on an edge lie inside a curve, not on a node                                                                                                                                                           | Moving a node can leave a dart off the line, so it must be **reported** (decision 5)                                                                                                                    |
| Notch ids repeat inside a piece in 18 cases, always on different edges                                                                                                                                                                | Uniqueness is `edgeId` + `id`, not `id`                                                                                                                                                                 |
| The prototype writes an allowance on every edge                                                                                                                                                                                       | Changing a document setting would change nothing. With decision 3, 35,338 of 36,809 edges (folds included) need no number of their own and the output stays the same                                    |

## Acceptance criteria (this plan fills the placeholder in the issue)

- [ ] `patternDocumentSchema` is on `main` and refuses every broken document below with its code.
- [ ] An unedited engine pattern makes the round trip as defined above, for all fixtures and sizes.
- [ ] Any 50 commands undo and redo exactly, and every state in between is a valid document.
- [ ] `toPatternResult` never throws for a valid document; a problem shows as a `fail` check, which the PDF and nesting workers already refuse.
- [ ] Opening an unknown or newer version is refused with a code and the input is not changed.
- [ ] The package's main entry loads no drafting code. `ENGINE_VERSION` and all existing engine snapshots stay unchanged.

## Approach, in commit order

1. **Schemas.** `pattern-document.ts` as on the format page, plus `patternCategorySchema`.
2. **Engine, no geometry change.** One public function finishes loose pieces, so the adapter does not fake a `DraftContext` (`{} as never` in the prototype) and the engine does not publish a dozen internals.
3. **`packages/pattern-document`, main entry `.`** (safe for the page and the API): outline mapping, commands, history, migrations.
4. **`packages/pattern-document/adapter`** (workers and server only): `fromPatternResult`, `finishPiece`, `toPatternResult`.
5. Boundary rules, print script, docs.

Not here: loop clean-up of the cut line (P2b #553), homography and tracing (P3), drawing commands (P2a), moving darts as objects (P2c), the worker and `transpilePackages` (P1c), SVG path data for the page (P1c).

## Files

**Create**

| File                                                                                                                                                  | Purpose                                                                                          | Checked first, and why it does not fit                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/schemas/src/pattern-document.ts` + test                                                                                                     | Zod format, limits, refusal codes                                                                | `designSpecSchema` holds no free shape; `patternResultSchema` names edges by index (ADR-541). Point, dart, mark, label, grain and cut schemas are reused from `pattern.ts`                                  |
| `packages/engine/src/pipeline/complete-piece.ts`                                                                                                      | `completePiece` **moved** out of `generate-pattern.ts`                                           | Not new code; avoids an import cycle with the next file                                                                                                                                                     |
| `packages/engine/src/pipeline/finish-drawing.ts` + test                                                                                               | `finishOutline(draft, seamAllowance)` and `finishDrawing(input)` for pieces with no `DesignSpec` | `generatePattern` needs a spec and measurements. This only composes existing steps                                                                                                                          |
| `packages/engine/src/finishing/public.ts`                                                                                                             | Entry `@tafsila/engine/finishing`: those two functions and their types                           | The root entry also exports everything else                                                                                                                                                                 |
| `packages/engine/src/geometry/subdivide.ts` + test                                                                                                    | `subdivideCubic`: the de Casteljau points, no asserts                                            | The maths is inside `splitCubic` and is **moved** here; `splitCubic` calls it. `splitCubic` itself pulls in `segment.ts`, whose text is a marker of `check-engine-chunk.mjs`, so a page could not import it |
| `packages/pattern-document/{package.json,tsconfig.json,vitest.config.ts}`                                                                             | Package, 85% coverage floor                                                                      | Copied shape of `packages/nesting`                                                                                                                                                                          |
| `src/index.ts`, `src/outline.ts` + test                                                                                                               | Nodes to segments and back, `nodeIndex`, `edgeRun`                                               | Nothing maps node ids today                                                                                                                                                                                 |
| `src/node-edits.ts` + test                                                                                                                            | Move node, move handle, insert, remove, set type                                                 | New behaviour; the curve split comes from `subdivideCubic`                                                                                                                                                  |
| `src/commands.ts` + test                                                                                                                              | `EditorCommand`, `applyCommand`                                                                  | The web has only per-screen form state; `zundo` and Immer rejected in ADR-541                                                                                                                               |
| `src/history.ts` + test                                                                                                                               | `createHistory`, `execute`, `undo`, `redo`, limit 200                                            | As above                                                                                                                                                                                                    |
| `src/migrate.ts` + test, `src/test-support/document-v1.json`                                                                                          | `openPatternDocument`, frozen version 1 sample                                                   | No versioned JSON reader exists in the repo                                                                                                                                                                 |
| `src/adapter/{index,from-result,to-result}.ts` + tests                                                                                                | The adapter                                                                                      | New                                                                                                                                                                                                         |
| `scripts/print.ts`                                                                                                                                    | Prints an engine pattern before and after one edit, for the manual cases                         | `engine:print` takes no document; its `renderSvg` is reused                                                                                                                                                 |
| `packages/test-fixtures/src/pattern-document.ts`                                                                                                      | `squareDocument`: hand-made, one curve, one edge that crosses the start node                     | `pattern.ts` there holds `PatternResult` fixtures; P1b and P1c reuse this                                                                                                                                   |
| `docs/decisions/548-pattern-document-core.md`, `docs/test-cases/engine/548-pattern-document.md`, `docs/handbook/learning-log/548-pattern-document.md` | Docs                                                                                             |                                                                                                                                                                                                             |

**Change**

- `packages/schemas/src/{design-spec,pattern,index}.ts`; `packages/schemas/json/pattern-result.schema.json`, `packages/api/openapi.json` and the Postman files (all generated).
- `packages/engine/package.json` (entries `./finishing`, `./subdivide`), `pipeline/generate-pattern.ts`, `geometry/bezier.ts`, `geometry/index.ts`.
- `packages/engine/src/layout/place-labels.ts`: split `placeLabelsStep` so the block text is an argument; the step keeps its output.
- `packages/engine/src/finishing/darts.ts`: the two placement checks return a problem; `assertDarts` throws it as today.
- `packages/engine/src/validation/rules/{structural,labels,seam-match,notches,darts}.ts` and `pipeline/feature-module.ts`: their context type becomes `Pick<DraftContext, "pieces">`. I checked: these five files read nothing else.
- `packages/engine/src/validation/messages.ts`: messages of the new codes, Arabic and English.
- `packages/test-fixtures/src/index.ts`, `.dependency-cruiser.cjs`, `eslint.config.mjs`, `pnpm-lock.yaml` (workspace links only, **no new external dependency**).

## Contracts

```ts
// @tafsila/pattern-document
openPatternDocument(raw: unknown): PatternDocument            // throws PatternDocumentError { code, issues }
applyCommand(doc, command): PatternDocument                   // same object when nothing changed
createHistory(doc) · execute(history, command) · undo(history) · redo(history)

// @tafsila/pattern-document/adapter
fromPatternResult(result, { title, versionId? }): PatternDocument
finishPiece(doc, pieceId): { piece: Piece; cutLine: "engine" | "failed" } | null
toPatternResult(doc): PatternResult

// @tafsila/engine/finishing
finishOutline(draft, seamAllowance): { piece: Piece; cutLine: "engine" | "failed" }
finishDrawing({ drafts, seamAllowance, category, sizeLabel, createdFrom, relabel }): PatternResult
```

`cutLine` gains `"cleaned"` in P2b.

**Schema:** codes on the format page plus `DUPLICATE_EDGE_ID`, `DUPLICATE_NOTCH_ID` (same edge), `DUPLICATE_LAYER_ID`, `EDGES_OVERLAP` and `NOTCH_PARTNER_MISSING`. The last two make the engine throw today (`FINISHING_EDGES_OVERLAP`, `FINISHING_NOTCH_PARTNER_MISSING`), so they are refused at the door. A seam whose partner is missing is allowed: `SEAM_MATCH_BROKEN_REF` already reports it. Still `schemaVersion: 1`, since nothing is stored yet.

**API:** the `category` in a pattern response may also be `other`. Additive; no endpoint returns it yet. **Database:** none.

## Decisions (written to `docs/decisions/548-…`)

1. **`other` is a pattern category, not a garment category.** ADR-541 asked for the list of consumers: `garmentCategorySchema` feeds designs, AI analysis, the pickers, admin and title words, and none can handle `other`. So `patternCategorySchema` = garment categories + `other`, used only by `PatternResult.meta` and the document. The one non-test reader of `meta.category` is the title in `render/svg.ts`. A document without a category exports as `other`, not `dress` as in the prototype.
2. **Engine step only for the cut line.** When it throws, the piece keeps its stitch line and `STRUCT_MISSING_SA` fails; when it crosses itself, `STRUCT_SELF_INTERSECTION` fails. P2b adds the repair.
3. **Allowances follow the settings.** On opening, the setting of each kind is the value most of its edges use (a tie takes the larger); only different edges keep their own number. A fold is always 0.
4. **An edge may cross the start node.** The engine slices from first to last segment, so such an edge would measure 0. `toPatternResult` starts the outline at an edge start when one wraps. Engine patterns never wrap (0 of 7996), so they are untouched.
5. **Darts on a moved node.** Legs on the node (within 0.01 mm) move with it. Other darts stay, and new checks `DART_OFF_EDGE` and `DART_APEX_OUTSIDE` (FR-VAL-07, documents only) fail when they no longer fit. Likewise `NOTCH_OFF_EDGE` (FR-VAL-04) when an edge became shorter than its notch distance. Nothing is silently corrected.
6. **Labels.** Until the first geometry edit the stored labels are printed. After it, and for drawn or imported pieces, name, cut and size are placed again: name and size text from the stored label when there is one (this keeps the client label), cut text from the piece. The 10 cm square is placed again too.
7. **Node types stay true.** Setting `smooth` lines up the two handles and keeps their lengths; `symmetric` also makes them equal (their mean). Inserting a node next to a symmetric one turns that one into `smooth`, because its handle gets shorter. The prototype only changed the word.
8. **Refused commands do nothing:** unknown id, a number that is not finite, a negative allowance, removing a node an edge needs, or going below 3 nodes. They return the same object and add no history entry.
9. **`set-edge-allowance` does not detach** an engine document; the five others do (FR-EDIT-02).

No `needs:decision`: everything is cheap to change before P1b stores the first document.

## Reuse

`withSeamAllowance`, `completeNotches`, `completePiece`, `placeBlock`, `cutInfoText`, `sizeLabelText`, `scaleSquareStep`, `buildReport`, `rawInputHash`, the five rule lists, `pathLength`, `samePoint`, `lerp`, `DEFAULT_SEAM_ALLOWANCE_MM`, `seamAllowanceOptionsSchema`, `PATH_JOIN_TOLERANCE_MM`; fixtures in `designs.ts` and `SIZE_MATRIX`; `renderSvg`; package set-up of `packages/nesting`.

**Boundary rules** (dependency-cruiser): `pattern-document-is-pure` (only schemas and engine, no app, API or UI); outside `src/adapter/` it may import only `@tafsila/engine/subdivide`; the web imports the adapter only in worker files, like the nesting rule. ESLint: no `Date` or `Math.random`, as in the engine.

## Test plan

| Kind                  | Cases                                                                                                                                                                                                                                                                                                                                                                                                              |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit, schema          | `squareDocument` parses; one broken copy per code; 20,001 nodes gives `TOO_MANY_NODES`; `NaN` and `Infinity` refused; `patternResultSchema` accepts `other`, `designSpecSchema` refuses it; JSON schema file is fresh                                                                                                                                                                                              |
| Unit, engine          | `subdivideCubic` at t = 0.25 on a known curve, and `splitCubic` unchanged; `finishDrawing` on a 200 x 300 mm rectangle with 15 mm gives a 230 x 330 box; a curve of 5 mm radius with 30 mm allowance gives `failed` and a failing report, no throw                                                                                                                                                                 |
| Unit, edits           | Move a node by (10, -5): both handles and a dart leg on it move the same, others do not; handle on corner, smooth and symmetric nodes; insert at t = 0.37 on a line and on a curve; every refusal of decision 8 returns the same object                                                                                                                                                                            |
| Unit, migrate         | Frozen version 1 opens equal; version 2 `DOCUMENT_TOO_NEW`; version 0, `"1"`, 1.5, missing, `null`, an array `DOCUMENT_VERSION_UNKNOWN`; broken content `DOCUMENT_INVALID` with the inner codes; a test-only 0 to 1 step runs in order; a deep-frozen input is not changed                                                                                                                                         |
| Unit, adapter         | Edge over the start node keeps its length and notch; notch `from: "end"`; one changed setting moves only the edges that follow it; one-edge allowance 30 mm; blank document exports as `other`; labels kept before an edit and inside the piece after it; `NOTCH_OFF_EDGE` and `DART_OFF_EDGE` appear                                                                                                              |
| Property (fast-check) | Round trip: all fixtures x sizes S, M, XXL and `pear` in the normal run, every size behind an environment flag. Any 50 commands: valid states, undo to the same first object, redo to the same last one. `toPatternResult` never throws after 1 to 20 wild commands and passes `patternResultSchema`. Insert keeps the outline within 0.01 mm. 201 commands keep 200 entries; a new command after undo clears redo |
| Visual                | One SVG snapshot: `seedDress` size M front bodice before and after one node move. Existing engine snapshots show no diff                                                                                                                                                                                                                                                                                           |
| Speed                 | `finishPiece` under 50 ms on the piece with most nodes (116), relaxed under coverage like `generate-pattern.budget.test.ts`                                                                                                                                                                                                                                                                                        |
| Integration           | `buildA4Pdf` in `packages/export` accepts a `toPatternResult` of `seedDress` (test only)                                                                                                                                                                                                                                                                                                                           |
| e2e                   | None, there is no screen                                                                                                                                                                                                                                                                                                                                                                                           |

**Manual cases** (`docs/test-cases/engine/548-pattern-document.md`)

| ID            | Case                                                              | Expected                                                            |
| ------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------- |
| TC-ENG-548-01 | Print `seedDress` size M directly and through a document, no edit | The two sheets match when laid over each other                      |
| TC-ENG-548-02 | Print with one side-seam node moved 20 mm                         | Only that side changed, the cut line follows, labels are inside     |
| TC-ENG-548-03 | Print at 100%                                                     | The 10 cm square measures 10 cm                                     |
| TC-ENG-548-04 | Move a waist node past a dart                                     | The script lists the dart problem in Arabic and English and exits 1 |

## Docs to update

Format page (now in the code, new codes, meaning of "identical", decisions 3 to 7), `docs/engine/README.md` (finishing entry, new checks), `ARCHITECTURE.md` (package row, "planned" removed for the package), `CONTEXT_MAP.md`, SRS (FR-EDIT-01, FR-EDIT-02, §6 `meta.category`), repo map in `CLAUDE.md`, `docs/handbook/map/repo-tour.md`, glossary (pattern document, command history), test-case and learning-log indexes. Seed data: none. OpenAPI and Postman: regenerated.

## Risks

| Risk                                                                  | Handling                                                                                                                                                                                      |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The engine refactor changes output                                    | Moves only; every existing snapshot must be unchanged and `ENGINE_VERSION` stays 0.16.0                                                                                                       |
| The page loads the engine by accident                                 | Two entries, the dependency-cruiser rule, and `check-engine-chunk.mjs` once P1c uses it                                                                                                       |
| The format is wrong for later phases                                  | Nothing is stored before P1b, so it can still change freely; after that, migrations exist from day one                                                                                        |
| A newer engine offsets differently from the one that drew the pattern | The document keeps the original `engineVersion`; "identical" holds for the same version. P1c exports an untouched pattern from its saved version                                              |
| Size                                                                  | Stays `size:L`. Not split: the schema alone cannot be proven without the adapter. If the PR passes about 1500 lines without tests and generated files, steps 1 and 2 go first in their own PR |

## Labels and needs

`size:L`, `plan:opus`, `build:opus` stay. `needs-interactive.mjs` answers `no`. `status:plan-review` stays until Merna approves.

**Needs from Merna:** only approval (`status:ready`).

## Deviations

- **Limit on numbers (`VALUE_OUT_OF_RANGE`, 20 m) and `PIECE_ID_INVALID`:** not in the plan. Without the first, a valid document could overflow the geometry or make a scan endless, so "never throws" would not hold. Without the second, `a/b` + `c` and `a` + `b/c` would share one allowance key.
- **`edgeRun` is `documentEdgeRun` in `packages/schemas`:** the overlap check of the schema needs the same walk; two copies would be duplication. `nodeIndex` was not needed.
- **`buildReport` moved to `pipeline/build-report.ts`:** importing it from `steps.ts` would load every block drafter into the finishing entry.
- **The scale-square scan gets a coarser step above 4 m:** a random edit that made a 20 m piece took 154 s. The longest generated piece is 2.35 m, so no output changes.
- **A cut line with a gap above 0.05 mm counts as `failed`:** `offsetPath` can return a line with gaps of up to 34 mm for a wild outline without throwing.
- **`patternResultSchema` is not required of the cut line in two tests:** 10 of the 1100 generated patterns already break its 0.01 mm join rule by up to 0.0175 mm. This is an existing engine bug (decision 548, 10); fixing it changes engine output, which this issue must not do.
- **A smooth type is refused on a node without two handles:** there is nothing to line up, so the word would not be true (decision 548, 7).
- **`rawInputHash` is also exported from `@tafsila/engine/finishing`:** the adapter needs it for `createdFrom`, and the root entry loads the whole engine.

# Plan: #551 Editor P1d, SVG import with a security review of hostile files

Status: approved, as passed on by the coordinating session on 2026-12-30. Slices A and B are built ([decision 551](../decisions/551-svg-import.md)); slice C waits for its board.

**References:** [ADR-541](../decisions/541-pattern-editor.md) (`DOMParser` and `svgpath`, file markup never enters the page), [ADR-549](../decisions/549-pattern-document-storage.md), [ADR-550](../decisions/550-editor-screen.md), [decision 575](../decisions/575-editor-saving.md), [ADR-535](../decisions/535-workshop-subscriptions.md), [decision 543](../decisions/543-editor-start-screen.md), [format](../engine/pattern-document.md). SRS FR-EDIT-10 (SVG part). Board: `EditorStart` (the drop zone); the import dialog has **no board yet**.

## Goal

A tailor chooses an SVG file on "New pattern", checks its size and pieces, and the editor opens it as an editable pattern in true centimetres. The file is read as data on her device; only numbers and short names leave the reader.

## What the user does

1. "New pattern" > "From a photo or file" > **SVG file**: choose or drop one file.
2. The dialog shows the closed lines of the file as pieces, drawn by us from numbers, each with a tick, its name and its size in cm.
3. **Size.** The width of the largest piece is in a field in cm. When the file states its size in mm, cm, in or pt, the field is filled and can be corrected. When it does not (`px`, no unit, no size), the field is filled at 96 dots per inch with a warning, and she must confirm or correct it.
4. **Which line is it?** No answer is chosen for her, because a wrong guess ruins cloth:
   - _Without allowance:_ the line is the stitch line; our allowances are added around it.
   - _With allowance:_ the line is the cut line; she gives the allowance it holds (1 cm shown). The stitch line is worked out inwards.
   - When a piece has two lines, one inside the other, the first answer takes the inner one and the second the outer one.
5. "Open in the editor" stores the document and opens it. It is saved, versioned and exported like any other.

The dialog says what was left out ("12 inner lines, 3 texts, 1 picture"). Nothing is dropped in silence.

## Gaps this phase must close

- **The editor opens only a pattern version.** Its route, its export text and its measurements all come from a `versionId`. An imported document has none, so it needs a way in by its own id. P2a (#552) and P3a (#556) need the same one.
- **An imported drawing could not be found again** after leaving: no screen lists documents.
- **`DOMParser` does not exist in a worker** (checked in Chromium). The page parses the text and collects attributes; every calculation runs in the editor worker.
- **An allowance of 0 cannot be exported:** `STRUCT_MISSING_SA` refuses it (ADR-550). So "with allowance" must find a real stitch line, not store 0.

## Measured before planning

Headless Chromium, this repo's engine, `svgpath` 2.8.0 (MIT, no dependencies, 43 kB unpacked). Throwaway scripts, not in the repo.

| Question                                                                                                              | Result                                                                                                                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Does `DOMParser` run scripts, `onload`, `onerror`, or load pictures, frames, CSS, an XSL sheet or an external entity? | No script ran and no request was sent                                                                                                                                                                      |
| Entity bomb (4 to 8 levels)                                                                                           | Refused by Chromium at once ("Entity too big"). Firefox and Safari **not measured**, so we refuse entities ourselves                                                                                       |
| Slowest 2 MB file for the page                                                                                        | 500,000 empty elements: 645 ms. 120,000 paths: 202 ms                                                                                                                                                      |
| `svgpath` on 2 MB of path data                                                                                        | At most 199 ms                                                                                                                                                                                             |
| `svgpath` on broken data                                                                                              | **It keeps the good half** and only sets `err`; a broken `transform` is ignored; a huge scale gives `Infinity`. The reader must check all three                                                            |
| Self-crossing check, 5000 nodes in one line                                                                           | 323 ms (it grows with the square); 2000 nodes 56 ms                                                                                                                                                        |
| Stitch line worked back from a cut line, engine `offsetPath`, 109 different pieces of our size M fixtures             | At 1 cm: 103 give the same cut line within 0.1 mm. At 1.5 cm: 101. At 2 cm: 84 of 105. The rest cross themselves (off by 7 to 20 mm) or throw, always in narrow facings and tight curves, and are detected |

## Security design

The file is hostile until it has become numbers. Each row has a test.

| Threat                                             | Defence                                                                                                                                                                                                                                                         |
| -------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Script, handlers, `foreignObject`, `javascript:`   | The text goes only to `DOMParser`. Its document is never attached, cloned or imported into the page. No `innerHTML`, `dangerouslySetInnerHTML`, `<img>`, blob or data URL of the file, not even for the preview. An ESLint rule holds this in the import folder |
| Requests to outside (tracking, internal addresses) | The same: a parsed document loads nothing. `href`, `url()` and `<style>` are never read                                                                                                                                                                         |
| XXE and entity bombs                               | Any `<!ENTITY` or a `<!DOCTYPE` with `[` is refused **before** parsing. A plain `<!DOCTYPE svg PUBLIC ...>` is allowed. The text is decoded as strict UTF-8 first, so UTF-16 cannot hide one                                                                    |
| Compressed bomb (`.svgz`)                          | The first bytes `1f 8b` are refused with "save it without compression"; nothing is unpacked                                                                                                                                                                     |
| Freezing the page                                  | File at most 2 MB, checked by `file.size` before reading. At most 60,000 `<` before parsing. Then 20,000 elements, 64 levels, walked with a list and not recursion                                                                                              |
| `<use>` bomb                                       | `<use>` and `<symbol>` are never expanded; they are counted as left out                                                                                                                                                                                         |
| Freezing the worker                                | 60,000 path commands, 100 closed lines, 2000 nodes per piece and 3000 per document. The worker is stopped after 10 s and the import refused                                                                                                                     |
| A stored file that freezes the editor later        | The worker draws and checks the finished document **before** it is stored, inside the same 10 s                                                                                                                                                                 |
| `NaN`, `Infinity`, huge numbers                    | `svgpath.err`, a strict check of `transform`, and finite values after every step. `openPatternDocument` then applies the 20 m limit                                                                                                                             |
| Names that mislead or break something              | Text only, rendered by React and `escapeXml`. Control, bidi-override and half-surrogate characters removed, 60 characters. The file never gives an id: ids are ours (`p1`, `n0`, `e0`), so nothing like `__proto__` becomes a key                               |
| A false name or type                               | The extension and MIME type are only hints; the root element must be `svg`                                                                                                                                                                                      |
| Skipping the page and posting to the API           | Nothing new: #549 checks every posted document (items, size, ranges, texts, origin)                                                                                                                                                                             |

**The file is never uploaded.** Errors sent to Sentry carry a code, never file text or its name.

**Review:** the `security` subagent audits the PR with this table and the hostile fixtures; its findings go in the PR and High or Critical ones are fixed before merging. Known and not part of this issue: the app has no Content-Security-Policy. It would be a second wall for the whole app and deserves its own issue; no defence above counts on it.

## Reading the file

- **Shapes:** `path`, `polygon`, `polyline`, `line`, `rect` (also rounded), `circle`, `ellipse`, with every `transform` up to the root and the `viewBox`. Skipped with their contents: `defs`, `clipPath`, `mask`, `pattern`, `marker`, `symbol`, an inner `svg`, and anything with `display: none`.
- **Curves:** arcs become cubics with `svgpath`; quadratics are raised to cubics exactly.
- **Scale:** `width` and `height` with a unit against `viewBox`, following `preserveAspectRatio`. `origin.scale` keeps the mm of one file unit after her correction.
- **Closed lines:** each closed part of a path is one line. Open parts whose ends touch are joined (gap up to 1/10,000 of the drawing), because many programs write every side apart; an end that touches two others is not joined. Points closer than 0.01 mm become one.
- **Which are pieces:** closed lines of at least 2% of the largest, not inside another one. A four-sided frame as large as the page starts unticked and does not count as an outer line.
- **Two lines of one piece:** a closed line directly inside another, with at least 60% of its area.
- **Our own SVG files:** ids `piece-<id>-stitch` are recognised, so the stitch line is taken and "which line" is not asked.
- **The document:** origin `import` / `svg`; the pieces keep the places they have in the file; one edge between each two corners, kind `other`, our default allowances (or hers); quantity 1; the grain line vertical through the middle; the name from the layer label, `title` or id, else "Piece 1".
- **With allowance:** the worker offsets inwards, then outwards again. A piece whose new cut line is over 0.1 mm from the file's line is unticked with the reason. It is never changed in silence. P2b (#553) brings the repair for these.

## Slices

One PR each, in this order. Size **L** (was M): the way in by document id and the list were not in the first estimate.

| Slice                            | Content                                                          | Waits for           |
| -------------------------------- | ---------------------------------------------------------------- | ------------------- |
| **A. Open a document by its id** | Route, opening, export text without a version                    | -                   |
| **B. Reader**                    | Safe reading, geometry, document; no screen                      | -                   |
| **C. Dialog and list**           | Import dialog, "Imported files" list, texts, e2e, security audit | A, B, **the board** |

A and B get child issues after approval (a PR closes its issue, #186); C closes #551.

## Reuse

| Need                     | Built from                                                                                                                                                                                                                    |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create, save, versions   | `POST /api/pattern-documents { document }` takes origin `import` today; `useAutosave`, `useDocumentStorage`                                                                                                                   |
| Nodes, cut line, checks  | `pathToNodes`, `toPatternResult`, `openPatternDocument`, `offsetPath`, `withoutEmptySides`, `pointInPolygon`, `selfIntersections`                                                                                             |
| Worker                   | `shared/pattern-editor`: two new kinds of request. Not a new worker: it already holds the engine, and a second one would load it twice                                                                                        |
| Preview                  | `buildScenePiece` and `LINE_STYLES`                                                                                                                                                                                           |
| Dialog                   | `Dialog`, `RadioGroup`, `Checkbox`, `FormField`, `Spinner`, `Badge`, `ActionMenu` of `packages/ui`; flow like `ImportClientsDialog`; cm typing like `CmField`                                                                 |
| File input and drop zone | Checked `upload-design/components/DropZone.tsx` and `FileInput.tsx`: both read photo texts and photo types and belong to another feature. `DropZone` moves to `packages/ui` with its texts as props, and both features use it |

## Files

**A**

| File                                                                                                                | Change                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `apps/web/src/app/[locale]/(editor)/drawings/[documentId]/edit/page.tsx`                                            | Create: a document has no design, so it cannot live under `/designs/[id]/versions/...`                                                                                                                                                           |
| `apps/web/src/entities/pattern-document/hooks/use-pattern-documents.ts`                                             | `usePatternDocument(id)` around the existing `fetchPatternDocument`                                                                                                                                                                              |
| `apps/web/src/features/pattern-editor/PatternEditorScreen.tsx`, `hooks/use-open-document.ts`, `EditorWorkspace.tsx` | Take "what is opened": a version or a document. The shared part (frame, loading, error, storage) stays one component. Without a version there is no engine note, the measurements panel says there are none, and leaving goes to the "file" card |
| `apps/web/src/features/pattern-export/model/export-source.ts`                                                       | `storedDocumentSource(stored)`: title, newest version number, `ENGINE_VERSION` from `@tafsila/engine/version`, creation time                                                                                                                     |

**B**

| File                                                                                | Change                                                                                                                                                          |
| ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/pattern-document/package.json`                                            | `svgpath` 2.8.0, pinned; new entry `./import`                                                                                                                   |
| `packages/pattern-document/src/import/limits.ts`, `errors.ts`, `names.ts`           | Create: the limits above in one place, the error codes, the cleaning of names                                                                                   |
| `packages/pattern-document/src/import/outlines.ts`                                  | Create: joining, closing, choosing pieces and pairs. No SVG in it, so P2d (PDF, DXF) uses it too                                                                |
| `packages/pattern-document/src/import/svg/{shapes,units,path-data}.ts`              | Create: attributes to lines and cubics in file units                                                                                                            |
| `packages/pattern-document/src/import/to-document.ts`                               | Create: chosen lines, scale and answers to a `PatternDocument`                                                                                                  |
| `apps/web/src/shared/pattern-import/read-svg-file.ts`                               | Create: size, first bytes, UTF-8, entities, `DOMParser`, walk to plain data. The only place that sees the file; needs a browser, so it cannot be in the package |
| `apps/web/src/shared/pattern-editor/{protocol,editor-handler,use-editor-worker}.ts` | Requests `read-svg` and `make-import`; a time limit that stops the worker and starts a new one                                                                  |
| `.dependency-cruiser.cjs`, `eslint.config.mjs`, `scripts/check-engine-chunk.mjs`    | `./import` only in the worker; no HTML sinks in `shared/pattern-import`; `svgpath` in no page chunk                                                             |

**C**

| File                                                                                                                                                       | Change                                                                        |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `apps/web/src/features/pattern-import/` (`ImportPatternDialog`, `ImportedDrawings`, `components/`, `hooks/use-import-pattern.ts`, `model/import-state.ts`) | Create: the flow and the list (title, date, open, delete after asking)        |
| `apps/web/src/entities/pattern-document/`                                                                                                                  | `useCreatePatternDocument`, `usePatternDocuments`, `useDeletePatternDocument` |
| `apps/web/src/features/design-picker/NewPatternScreen.tsx`, `components/FilePanel.tsx`                                                                     | SVG is live; PDF, DXF and tracing stay "Soon"                                 |
| `packages/schemas/src/pattern-document-api.ts`, both document repositories                                                                                 | Optional list filter `originKind`                                             |
| `packages/ui/src/drop-zone.tsx`, `features/upload-design/components/PhotoPicker.tsx`                                                                       | Move the drop zone                                                            |
| `apps/web/messages/{ar,en}.json`, OpenAPI, Postman                                                                                                         | Texts; the new filter                                                         |

**Data:** no migration, no new environment variable, format stays at version 1. **API:** only `GET /api/pattern-documents?originKind=import`, optional, so older pages keep working.

**Plans (ADR-535):** import belongs to `paper_conversion`. The card shows its badge, nothing is refused.

## Errors

Each has an Arabic and an English text that says what to do, in `docs/errors.md` as browser-only codes: `IMPORT_TOO_LARGE`, `IMPORT_COMPRESSED`, `IMPORT_NOT_SVG` (also broken XML and wrong encoding), `IMPORT_HAS_ENTITIES` ("export it again as plain SVG"; older Illustrator files can have them), `IMPORT_TOO_COMPLEX`, `IMPORT_NO_PIECES`, `IMPORT_OUT_OF_RANGE`, `IMPORT_TIMEOUT`.

## Tests

| Kind                 | Cases                                                                                                                                                                                                                                                                                                                             |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit, geometry       | A 100 mm square written as `path`, `polygon`, `rect`, four `line`s, and under `translate(20) rotate(90) scale(2)` with half the size: always 100.000 mm. Units mm, cm, in, pt, px and none. A circle of radius 50 mm stays within 0.02 mm. `M0 0h10v10z m20 0h5v5z` gives two lines. An end that touches two others is not joined |
| Unit, choosing       | Page frame unticked; pocket in a front left out and counted; stitch line in cut line, both answers; 1 cm inside allowance gives the file's line back within 0.1 mm; `vNeckBlouse` `neck-facing-front` at 1 cm is unticked with its reason                                                                                         |
| Property             | Any fixture pattern > `renderPrintSheet` > import: same number of pieces, stitch lines within 0.02 mm, valid document. Random text as `d`, `transform`, `viewBox` or `points`: a valid document or a known code, never another exception or a number that is not finite                                                           |
| Hostile files        | One fixture per row of the security table. Limits at exactly the limit and one above. 3000 nodes store in under 1 MB                                                                                                                                                                                                              |
| Browser (Playwright) | Import the file with every active element while a listener counts requests and `window` flags: none, and no `script`, `foreignObject` or `image` of the file in the page. An endless worker is stopped at 10 s and the next file works                                                                                            |
| API                  | Filter `originKind`: only imports; another user's documents never; unknown value 422. Create with origin `import`, then a save that changes `scale` refused                                                                                                                                                                       |
| e2e, ar and en       | Choose the file, correct the size, answer, open, move a node, reload, the edit is there; find it in the list; delete it. Editor opened by id: export A4 with its title. A version opened the old way works as before                                                                                                              |
| Visual               | Dialog: choosing, warning about size, error                                                                                                                                                                                                                                                                                       |

**Manual cases** (`docs/test-cases/ui/551-svg-import.md`): TC-UI-551-01 our own SVG and back; 02 file in mm; 03 file without units, size corrected; 04 with allowance; 05 two lines per piece; 06 wrong file (a photo renamed `.svg`); 07 too large; 08 hostile file, network panel empty; 09 real files from Inkscape, Illustrator and a pattern program; 10 leave and find it in the list; 11 printed A4, the 10 cm square and one piece measured with a ruler; 12 Firefox and Safari with the hostile file; 13 keyboard and screen reader; 14 another user's document id; 15 phone: the dialog works, the editor shows only (ADR-550).

## Docs in the same PRs

`docs/decisions/551-svg-import.md`, SRS FR-EDIT-10 (SVG built) and the list filter, `docs/engine/pattern-document.md` (import), `docs/errors.md`, frontend README (Pattern editor), documents tutorial, CONTEXT_MAP, test cases, handbook (`svgpath` card, "XXE and entity bomb" term, learning log), CLAUDE.md status. This file gets its "Deviations".

## Decisions taken (go in the decision file)

1. The page parses, the worker calculates; the file never leaves the device.
2. The user says which line the file holds. There is no preset answer.
3. A file without a real unit must have its size confirmed.
4. Entities, compression, `<use>` and CSS classes are not supported. What is left out is counted on screen.
5. Inner lines (darts, notches, fold lines, texts) are **not** imported: format version 1 has no place for a free line. When P2a adds construction lines, import can fill them.
6. Imported drawings are listed under the "file" card, not between designs.

## Risks

| Risk                                                      | Handling                                                                                                                                                |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wrong size ruins cloth                                    | The size in cm is always shown and can be corrected; a stated unit is not trusted in silence; the printed 10 cm square is a manual case                 |
| Hem and side have different allowances, she can give one  | The cut line is still the file's. The dialog says the stitch line is only right where the allowance is as given; each edge can be changed in the editor |
| Real files differ from ours                               | Case 09 needs real ones. Only files we may share become fixtures; the others are tested by hand                                                         |
| Name, quantity and grain line cannot be edited before P2b | The dialog says that quantity and grain are ours, and P2b (#553) edits them. The checks still run                                                       |
| Traced drawings with thousands of points                  | Refused with the reason; simplifying lines comes with P3b                                                                                               |
| Other browsers read hostile XML differently               | Our checks run before the parser; case 12                                                                                                               |

## Acceptance criteria

- [ ] Merna approved a board of the import dialog and the list before slice C.
- [ ] An SVG in mm opens in the editor within 0.02 mm of the file; one without units cannot be imported before its size is confirmed.
- [ ] The user chooses "with" or "without allowance"; a piece whose cut line cannot be kept within 0.1 mm is reported, not changed.
- [ ] Every threat in the table has a test, no request leaves the browser, and no element of the file enters the page.
- [ ] The `security` audit is in the PR with no open High or Critical finding.
- [ ] An imported pattern is saved, found again, deleted, and exported at true size.
- [ ] Tests, docs and test cases updated.

## Not here

PDF and DXF (P2d), darts and notches from a file, `<use>` and `<style>`, simplifying lines, plan checks (#567), a Content-Security-Policy, drawing below 1024 px.

**Size:** L. **Build:** `build:opus` stays: hostile input and geometry are easy to get subtly wrong. **`needs:interactive`:** no. No costly decision, so no `needs:decision`.

## Deviations

- **Slices A and B are one PR**, and no child issues were made: #551 stays open for slice C.
- **The limits, codes and names are also in the main entry** of the package (`import/contract.ts`): the page needs them.
- **Arcs use the engine's `arcToCubics`,** not `svgpath`, which is 0.3 mm off at the radius of a circle skirt.
- **The limit of 100 closed lines** counts only lines of at least 2% of the largest. The node limits are checked for the chosen pieces when the document is made.
- **`storedDocumentMeta`** instead of `storedDocumentSource`: the editor already builds the export source and only needs the printed texts.
- **The "Edited by hand" badge** is shown for engine patterns only, and leaving is called "Leave the editor", because a drawing of its own has no design to return to.
- **A CSS transform** (`style` or `transform-origin`) makes a shape unreadable and counted. A guess would misplace it.
- **Two document types, or one that is not `svg`,** are refused like entities.
- **Format 2** (#552) was merged meanwhile: an imported document has its empty lists of lines and guides and the construction layer. Inner lines are still only counted.
- **CSS that hides, moves or reshapes something** (a `<style>` sheet, an outside sheet, a size in the `style` of the root) is counted (`leftOut.styles`), and the size is then not taken as known. It is not tied to single shapes, so **the dialog of slice C must warn** when the count is above 0: a hidden shape can be among the pieces.
- **A tower of 30,000 levels** is refused by Chromium's own parser first, so its code is `IMPORT_NOT_SVG`.
- **The hostile files run in a dev-only page** (`/dev/pattern-import`, 404 in production), because the dialog does not exist yet. Slice C can point the same spec at the dialog.

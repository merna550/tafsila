# Plan: #550 Editor P1c, editor screen

Approved plan, copied from the [plan comment on #550](https://github.com/merna550/tafsila/issues/550#issuecomment-8168190882). What changed while building is in [Deviations](#deviations).

**References:** `EditorPro.dc.html` (layout, dark and light), `DrawStyle.dc.html` (lines, nodes, snap), both on the [canvas](https://claude.ai/artifact/LgFX4mrzubkCHfDyPeSftk). ADR-541, ADR-548, ADR-535. SRS FR-EDIT-02, 03, 05. `Editor.dc.html` stays the reference for P3a, `EditorStart.dc.html` for the entry step.

## Approach

1. A full-screen route, `/designs/[id]/versions/[versionId]/edit`, without the workshop side menu. It reads the saved version, and an **editor worker** drafts it and answers with a `PatternDocument`.
2. The page holds the document, its history, the selection and the tool in one Zustand store (allowed for this session by `apps/web/CLAUDE.md`). Every edit is an `EditorCommand` from #548.
3. The canvas is SVG in React, as ADR-541 measured. A drag changes the DOM through refs once per frame; the store changes once, on release. The worker returns the cut line, lengths and marks of the moved piece.
4. Export sends the **document** to the existing export worker, which runs `toPatternResult` and then the same A4, A0 and SVG builders.

The page does no drafting: curves on screen come from `nodesToPath` as real cubic Béziers, and every length, area and cut line comes from the worker.

## Split

WORKFLOW rule 4: an XL issue is split before it is built. Proposal: five sub-issues, created after Merna approves this plan, one PR each. #550 stays as their parent.

| Slice                       | Content                                                                                                             | Size | Build  | Depends on                               |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------- | ---- | ------ | ---------------------------------------- |
| **A. Drawing standard**     | Boards into the repo, editor tokens (dark, light), one line-style table for screen, PDF and SVG, single-piece scene | M    | sonnet | -                                        |
| **B. Canvas**               | Worker, store, route, pieces, rulers, grid, zoom, pan, selection, read-only panels                                  | L    | opus   | A                                        |
| **C. Editing**              | Move nodes and handles, snapping, live lengths, node type, allowance, insert, delete, move a piece, undo            | L    | opus   | B                                        |
| **D. Menus, export, entry** | Menu bar, problems list, export from the document, links into the editor                                            | M    | sonnet | C                                        |
| **E. Phone**                | Built from the phone board                                                                                          | M    | sonnet | C and **the phone board, not drawn yet** |

Order A, B, C, D. E starts when its board is approved. Until then a screen under `lg` (1024 px) shows the pattern with zoom, pan and export, and a line saying that editing needs a tablet or a computer. A to D do not wait for the board.

## What works in this phase, and what shows "Soon"

The board draws the whole editor. A tool that is not built stays visible, disabled and focusable, with "Soon" (قريبًا) in its tooltip, as on the start screen (ADR-543).

| Board element             | P1c                                                                                                   | Later                                                                                                                                   |
| ------------------------- | ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Toolbar                   | Select and move piece (V), edit nodes (A)                                                             | Rotate, polygon, rectangle, circle, curve, internal line: P2a. Dart, mirror: P2c. Allowance tool, notch, grain, text: P2b. Measure: P3a |
| Chips                     | Snap on/off, grid on/off, 2D                                                                          | 3D: #262                                                                                                                                |
| Pieces browser            | Pieces, select, show/hide                                                                             | "New piece": P2a                                                                                                                        |
| Browser tabs              | Pieces                                                                                                | Layers: P2a. Images: P3a                                                                                                                |
| Variables                 | The version's measurements, read-only                                                                 | Editable variables: P4                                                                                                                  |
| Properties                | Name, count, fold, size, area as text; edge length; node type and x/y; allowance of the selected edge | Editing name, count, fold, corners and notches: P2b                                                                                     |
| Property tabs             | Properties                                                                                            | Fabric, Grading (P5)                                                                                                                    |
| Floating bar on the piece | Not built: all its actions are later tools                                                            | P2a, P2c                                                                                                                                |
| "Saved", "Versions (3)"   | **Not shown before P1b**: nothing is saved yet                                                        | #549                                                                                                                                    |

## Files

**A. Drawing standard**

| File                                                                                     | Change                                                                                                                                                                                                                                                               |
| ---------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/design/pattern-editor/` (create)                                                   | The four boards, renders and a README. Today they exist only in the artifact and a temporary folder. Rendered with `scripts/shoot-canvas.mjs`                                                                                                                        |
| `docs/design-system/tokens.json`, `scripts/gen-tokens.mjs`, `packages/ui/src/tokens.css` | New group `editor` with `light` and `dark`, scope `[data-editor-theme]`. It overrides the brand roles, so `Button`, `Tabs` and `Dialog` follow, and adds `draw-*`: canvas, grid minor/major, ruler, cut, stitch, construction, dart, snap point/middle/perpendicular |
| `scripts/gen-tokens.test.mjs`, `scripts/design-tokens-contrast.test.mjs`                 | Both themes: text 4.5:1, lines and controls 3:1                                                                                                                                                                                                                      |
| `packages/engine/src/render/line-style.ts` (create), export in `scene-queries.ts`        | `LINE_STYLES`: weight and dash of each line. Checked: `layers.ts` (mm) and `packages/export/src/pdf/style.ts` (pt) each hold their own numbers, and neither can be read by a page                                                                                    |
| `packages/engine/src/render/layers.ts`, `packages/export/src/pdf/style.ts`               | Read their widths and dashes from `LINE_STYLES`                                                                                                                                                                                                                      |
| `packages/engine/src/render/scene.ts`, `scene-queries.ts`                                | Export `buildScenePiece(piece)` for one piece in its own coordinates (the private `scenePiece` without the sheet layout), plus `bodyLinesD` and `areaMm2`. Export `pathData` through `@tafsila/engine/viewer`                                                        |

**B. Canvas**

| File                                                                                                                                         | Change                                                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/pattern-document/src/adapter/from-result.ts`                                                                                       | Fix piece positions, see "Found while planning"                                                                                                                                                                                                                                                                                                                        |
| `apps/web/src/shared/viewport/` (create by **moving**)                                                                                       | `model/viewport.ts` and `use-viewport-gestures.ts` from `pattern-viewer`, with their types; the viewer imports them from there. New options: which button pans, and Space to pan                                                                                                                                                                                       |
| `apps/web/src/shared/pattern-editor/{protocol,editor-handler,editor-client,use-editor-worker,index}.ts`, `pattern-editor.worker.ts` (create) | Requests `open`, `finish` (one piece), `check` (whole document). Latest wins **per kind**, so a check never drops a drag. Checked: `preview-client.ts` and `export-client.ts` drop every earlier request whatever its kind                                                                                                                                             |
| `.dependency-cruiser.cjs`                                                                                                                    | `pattern-document-adapter-only-in-worker` also allows `editor-handler.ts` and `export-handler.ts`, as the export and nesting rules already do                                                                                                                                                                                                                          |
| `apps/web/src/app/[locale]/(editor)/layout.tsx`, `…/designs/[id]/versions/[versionId]/edit/page.tsx` (create)                                | Thin; `requireSignedIn()` as in `(print)`                                                                                                                                                                                                                                                                                                                              |
| `apps/web/src/features/pattern-editor/` (create)                                                                                             | `PatternEditorScreen.tsx`, `index.ts`; `model/` (selection, rulers, grid step, shortcuts, theme preference); `hooks/` (`use-editor-store`, `use-open-version`, `use-editor-theme`); `components/` (`EditorFrame`, `EditorToolbar`, `PieceBrowser`, `PropertiesPanel`, `EditorStatusBar`, `canvas/EditorCanvas`, `canvas/PieceDrawing`, `canvas/Rulers`, `canvas/Grid`) |
| `apps/web/messages/{ar,en}.json`                                                                                                             | Namespace `patternEditor`                                                                                                                                                                                                                                                                                                                                              |

**C. Editing**

| File                                                                                                                                                  | Change                                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `packages/pattern-document/src/commands.ts`                                                                                                           | New command `move-piece` (changes `placement`, does not detach)                                                                                                                                                          |
| `packages/pattern-document/src/snap.ts` (create)                                                                                                      | Pure: nearest grid point, node, middle of a straight side, or horizontal/vertical alignment with a node of the same piece, within a radius in mm. Checked: `SnapPoint` in the viewer only lists points and finds nothing |
| `features/pattern-editor/components/canvas/{NodeLayer,HandleLayer,SnapIndicator,LiveLength}.tsx`, `hooks/{use-node-drag,use-editor-keys}.ts` (create) | Drag, indicators, keys                                                                                                                                                                                                   |
| `PropertiesPanel.tsx`                                                                                                                                 | Fields for node type, x/y and edge allowance; each sends one command                                                                                                                                                     |

**D. Menus, export, entry**

| File                                                                                                                                     | Change                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/ui/src/action-menu.tsx`, `menu-button.tsx` (create), test, story                                                               | `MenuButton`: text trigger, shortcut text, separators, disabled entries. Shares the menu body with `ActionMenu`, which only has the three-dots trigger. No new package |
| `apps/web/src/shared/pattern-export/{protocol,export-handler}.ts` + tests                                                                | A job carries either `input` (as today) or `document`                                                                                                                  |
| `features/pattern-export/model/export-source.ts`, `components/ExportDialog*.tsx`                                                         | `documentExportSource(...)` and the confirmation step below                                                                                                            |
| `features/pattern-editor/components/{EditorMenuBar,ProblemsSheet}.tsx`                                                                   | Menus File, Edit, View, Pattern, Measurements, Help. Problems = the viewer's `ValidationReport` in a `Sheet`                                                           |
| `features/pattern-page/components/{VersionUseActions,PatternPageHeader}.tsx`, `features/design-picker/components/DesignLibraryPanel.tsx` | "Open in the editor"; on the start screen only when `currentVersionId` is set                                                                                          |

**Reused as they are:** `IconButton`, `Tooltip`, `Tabs`, `SegmentedControl`, `Input` in `FormField`, `Select`, `Badge`, `Dialog`, `Sheet`, `useToast`, `DataState`; `useVersion`, `versionPreviewInput`, `useDesign`; `useLeaveWarning`, `safe-storage`, `mmToCmText`, `requireSignedIn`; `usePatternExport`. `useBrandOnBody` is the model for putting the theme on `<body>`, because dialogs and menus open outside the frame.

**No change** to the database, schemas, HTTP API, OpenAPI, Postman or seed data. **No new dependency.**

## Drawing rules (acceptance for A to C)

| Line         | Screen weight | Dash                                |
| ------------ | ------------- | ----------------------------------- |
| Cut          | 2.4 px        | solid                               |
| Stitch       | 1.2 px        | 7 4                                 |
| Construction | 1 px          | 14 4 2 4                            |
| Grain        | 1.6 px        | solid, an arrow at each end         |
| Notch        | 1.8 px        | 5 mm tick; one, two or three        |
| Dart         | 1.6 px        | own colour, light fill, drill point |
| Fold         | 1.8 px        | solid, with the word                |

- Lines use `non-scaling-stroke`, so the weight is the same at every zoom. Notches and arrows keep their true size in mm.
- Print: one factor, 0.15 mm per screen unit. The cut line becomes 0.36 mm (SVG today 0.35, PDF 0.21), the stitch line 0.18 mm. Print stays black and grey, for home printers.
- Corner node = square, smooth node = circle, selected = filled. Handles show only on the selected node. Hit area 44 px for touch, 20 px for a mouse, the nearest node wins.
- Snap: pink square (point), green triangle (middle), orange sign with a guide line (perpendicular/parallel). The live length shows the edges touching the moved node and sits on the line. The **intersection** sign is drawn and tested here; finding intersections needs guide lines, so it arrives with P2a.
- Rulers and grid: minor 1 cm, major 5 cm; minor lines hide when 1 cm is under 6 px, ruler numbers thin out. Zoom to cursor, fit all, fit selected piece, pan with Space, middle button or two fingers.

## Decisions (the build writes `docs/decisions/550-editor-screen.md`)

1. **A failing check no longer blocks every export of an edited document.** Measured on 6 seed designs: moving one node by 10 mm on both axes fails validation in 44 of 88 cases (3 mm: 28; 1 mm: 2), nearly always `SEAM_MATCH_MISMATCH`, because the neighbour piece has not been changed yet. None was structural. With today's rule the export would refuse most edited patterns. So:
   - `STRUCT_OPEN_PATH`, `STRUCT_SELF_INTERSECTION`, `STRUCT_MISSING_SA`: export refused, the piece is named.
   - Any other failure: the dialog lists the problems and asks for a confirmation ("export anyway").
   - Generated patterns keep today's rule. This refines ADR-548, which left the choice to the exporter.
2. **Nothing is saved before #549.** The status bar says "Not saved", leaving asks first, and the banner says to export before leaving. The entry links of slice D may merge first, with that banner. #549 replaces it.
3. **An edited export says so.** Once detached, "(معدّل)" / "(edited)" is added to the title, and so to the cover, footer and file name. Otherwise the file would look like the untouched version.
4. **First geometry edit:** one toast, then a permanent badge "Edited by hand"; undo to the start removes the badge.
5. **Shortcuts read the physical key** (`event.code`), because on an Arabic keyboard V and A type other letters. Undo is Ctrl/Cmd+Z, redo Ctrl/Cmd+Shift+Z or Ctrl+Y. Arrows move a node 1 mm, with Shift 10 mm.
6. **Dark is the first theme,** as on the board; the choice is kept on the device.
7. **Plans:** the tool is `pattern_editing` (ADR-535). Nothing is locked before the start date, so this phase adds no check; #566 and #567 add it.

## Small differences from the boards

| Board                                                    | Built                                                                | Why                                                                    |
| -------------------------------------------------------- | -------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Dark: accent `#7C83FF` as text, filled buttons `#4338CA` | One lighter indigo, about `#8F95FF`, with dark ink on filled buttons | On the dark panel `#7C83FF` text is 4.3:1 and the `#4338CA` fill 1.7:1 |
| Construction `#8C97C8` on light                          | About `#6B76A8`                                                      | 2.7:1 is under 3:1                                                     |
| Middle sign `#0E8F6B` and dart `#B0145C` on dark         | Lighter shades on dark                                               | 2.8:1 and 1.7:1                                                        |
| Toolbar buttons 38 px                                    | 44 px                                                                | Pen and finger; the shared `IconButton` size                           |
| هامش الخياطة، بنسة، علامة قص، اتجاه القماش               | سماحة الخياطة، دارت، علامة المطابقة، خط النسيج                       | Glossary in `docs/design/copy.md`, as in ADR-543                       |
| Arabic digits                                            | Western digits                                                       | NFR-06                                                                 |

## Found while planning

`fromPatternResult` places pieces by width only and ignores where a piece's own coordinates start, so some open **on top of each other** (2 of 49 pieces in the 6 designs). It also puts everything in one long row. Slice B places them by their cut-line box in rows, like `layoutSheet`. It must merge before #549 stores documents; after that, stored positions would need a migration.

## Test plan

| Kind                                    | Cases                                                                                                                                                                                                                                                                                                                                           |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit                                    | `snap`: point 2 mm away wins over a grid line 1 mm away; nothing outside the radius; NaN refused. Rulers: steps at 0.1, 1 and 12 px/mm. Shortcuts: `KeyV` with `key: "ر"` selects the tool; ignored inside an input. `move-piece`: undo returns the same object, `detached` stays false                                                         |
| Unit (worker)                           | `editor-client`: ten `finish` requests give one answer; a `check` in between still answers. `export-handler` with a document: seed dress unchanged equals the export from `input`; crossing outline is refused; seam mismatch needs the confirmation                                                                                            |
| Property                                | After random commands on the seed designs, `buildScenePiece` gives finite numbers and closed lines. No two opened pieces overlap, over the seed designs in three sizes                                                                                                                                                                          |
| Visual                                  | SVG snapshots of the front dress piece with the new weights; Storybook for `MenuButton`; screenshots of the screen, ar/en, dark/light, 1280 and 1440, in the PR                                                                                                                                                                                 |
| Contrast                                | Every editor token pair in both themes                                                                                                                                                                                                                                                                                                          |
| Performance                             | `finishPiece` stays under 50 ms (existing guard). The drag e2e records p95 frame time in the PR, target 33 ms at 4x CPU slowdown                                                                                                                                                                                                                |
| Bundle                                  | `check-engine-chunk.mjs` passes; the page adds at most 60 kB gzip (ADR-541)                                                                                                                                                                                                                                                                     |
| e2e `pattern-editor.spec.ts`, ar and en | Open a saved dress, drag a node 20 mm, the cut line changes, undo, redo, export A4, file name ends with the edited title; keyboard only: Tab to a node, arrows, Delete, Ctrl+Z; leaving with edits asks; every toolbar button and node has a name and visible focus. `pattern-editor-touch.spec.ts` at tablet size: pinch, drag a node by touch |

Manual cases, `docs/test-cases/ui/550-pattern-editor.md`:

| ID           | Case                                                                        |
| ------------ | --------------------------------------------------------------------------- |
| TC-UI-550-01 | Open a saved version: every piece is there, none covers another             |
| TC-UI-550-02 | Drag a node with mouse, finger and pen; the cut line follows                |
| TC-UI-550-03 | Zoom from far to near: weights stay, curves stay smooth                     |
| TC-UI-550-04 | Snap to a point, a middle and an alignment: right sign, right length        |
| TC-UI-550-05 | Undo and redo ten edits                                                     |
| TC-UI-550-06 | One edge set to 3 cm: only its cut line moves                               |
| TC-UI-550-07 | Keyboard only, with an Arabic keyboard layout                               |
| TC-UI-550-08 | Print an edited piece: the test square is 10 cm                             |
| TC-UI-550-09 | Export with a seam mismatch asks; with a crossing outline refuses           |
| TC-UI-550-10 | Dark and light, Arabic and English: panels mirror, the drawing does not     |
| TC-UI-550-11 | **Merna, side by side with her reference screenshot:** lines, nodes, labels |
| TC-UI-550-12 | Safari on a Mac or iPad: nodes are visible and draggable                    |

## Docs to update

SRS FR-EDIT-02, 03, 05 · `docs/decisions/550-editor-screen.md` · `docs/engine/pattern-document.md` (`move-piece`, placement) · `docs/export/README.md` · `docs/frontend/README.md` and `design-system.md` (editor theme, `MenuButton`) · `docs/design/copy.md` (new terms) · `docs/CONTEXT_MAP.md` · `docs/ARCHITECTURE.md` (editor worker) · `docs/errors.md` · learning log · status in `CLAUDE.md`.

## Risks

| Risk                                                                                               | Handling                                                                                  |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Two PRs touch the document code (#549 and this)                                                    | Slice B's placement fix goes first; the store has one place where a save can be connected |
| New print weights change every SVG and PDF snapshot                                                | Slice A only, reviewed as pictures; geometry and `ENGINE_VERSION` do not change           |
| Safari may draw zero-length strokes differently (nodes are drawn that way so they keep their size) | TC-UI-550-12 in slice C; fallback is a separate layer in screen pixels                    |
| A version saved by an older engine opens with today's engine                                       | Same as the version page today; the editor shows the existing "older engine" note         |
| Moving the viewport code could break the viewer                                                    | Move only, no change in behaviour; the viewer e2e must pass unchanged                     |

## Labels and size

`size:XL` and `build:opus` stay on this parent; the slices carry their own. `needs-interactive` answers **no**. No costly or irreversible decision is open, so no `needs:decision`.

## Needed from Merna

1. Approve the plan and the five slices (`status:ready`).
2. A phone board, drawn and approved. It blocks slice E only.
3. One screenshot from the software she wants to compare with, before slice C is reviewed.

## Deviations

| Planned                                               | Built                                                                                                                      | Why                                                                                                             |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| One PR per slice                                      | One PR for slices A to D                                                                                                   | Asked by the coordinator of the build                                                                           |
| Nodes drawn as zero-length strokes inside the drawing | A separate layer in screen pixels                                                                                          | It was the plan's own fallback for Safari, and it also makes the nodes real buttons                             |
| The drag writes to the DOM                            | A `draft` in the store; one command when the node is let go                                                                | Simpler, and fast enough (see below)                                                                            |
| Node hit test on the drawing                          | By distance on the canvas                                                                                                  | Small signs keep a 44 px (touch) or 20 px (mouse) target, and the nearest node wins                             |
| Nodes on the cut line, as on the board                | On the stitch line                                                                                                         | The cut line is worked out from it                                                                              |
| Placement in rows with its own code                   | `layoutSheet` is reused                                                                                                    | Same rows as the print sheet                                                                                    |
| Layers, Images, Fabric and Grading tabs disabled      | They open and say that they are coming                                                                                     | A disabled tab cannot explain itself                                                                            |
| Leaving asks                                          | Back button, File menu, close and reload ask; the browser's Back button inside the app does not                            | Next.js gives no way to stop it; #549 makes the question unnecessary                                            |
| A test with a saved version only                      | Most browser tests use the dev page `/dev/workshop/pattern-editor` with answered API calls; one test takes the real way in | They run without a database, also on a developer's machine                                                      |
| p95 frame time as a limit                             | Recorded in the test report, no limit                                                                                      | A shared CI machine is too uneven                                                                               |
| Page adds at most 60 kB gzip                          | The editor adds 18 kB of its own; with everything it shares it is 62 kB                                                    | The rest is code it shares with the version pages, which the browser usually has by then                        |
| -                                                     | `buildScenePiece`, `notchData` skip sides without length                                                                   | The new property test found that a node on top of its neighbour broke the drawing                               |
| Slice E: phone layout from its board                  | Built on 2026-12-30 with the versions panel, the conflict question and the save states of #575                             | The board `EditorMobile` shows them together; differences in [decision 550a](../decisions/550a-editor-phone.md) |

Measured on a production build with the seed dress (9 pieces): p95 frame of a node drag about 17 ms, and 33 to 50 ms on a processor slowed down four times (the target was 33 ms), in a headless browser without a graphics card.

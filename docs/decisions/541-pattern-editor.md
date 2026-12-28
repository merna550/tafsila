# ADR-541 · 2026-12-28 · Pattern editor: own document and geometry, SVG canvas, no new library

**Context:** The epic #540 needs one editor for four starts: a blank sheet, a pattern of ours, an electronic file, and a photo of a paper pattern. #541 compared canvas, geometry, photo and import options and built a throwaway prototype on the branch `prototype/541-pattern-editor` (page `/{locale}/dev/pattern-editor`). The decision rules were written in the [plan](../plans/541-pattern-editor.md) before measuring. Nothing of the prototype is on `main`.

**Decision:**

| Topic          | Choice                                                                                                                         | New dependency     |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------ |
| Document       | Own `PatternDocument`, separate from `DesignSpec`: [format page](../engine/pattern-document.md)                                | none               |
| Export         | An adapter turns the document into a `PatternResult`; PDF, SVG, projector, nesting and direct cut stay as they are             | none               |
| Canvas         | SVG in React. A drag changes the DOM through a ref once per frame and writes the store on release                              | none               |
| Seam allowance | The engine's `offsetPath`; when its cut line crosses itself or throws, our own clean-up removes the loops and keeps the curves | none               |
| Undo           | Commands as plain data and one pure reducer; a history entry keeps the document before and after (unchanged parts are shared)  | none               |
| Threads        | An editor worker does offsets, lengths, crossings and export; the newest request wins (ADR-243, ADR-289)                       | none               |
| Photo scale    | Own 3x3 homography from four corners, shown with CSS `matrix3d`                                                                | none               |
| Tracing        | Own threshold, border following and simplification, in a worker                                                                | none               |
| SVG import     | `DOMParser` and `svgpath`; file markup never enters the page                                                                   | `svgpath` (P1d)    |
| PDF import     | `pdfjs-dist`, in its worker, on demand, **without its `standard_fonts/` folder**                                               | `pdfjs-dist` (P2d) |
| DXF import     | `dxf`; we convert the units ourselves                                                                                          | `dxf` (P2d)        |
| DXF export     | Own small writer                                                                                                               | none               |

Also decided: millimetres in storage and centimetres on screen; nodes with stable ids; the cut line is always derived; an engine document is marked `detached` at its first geometry edit and is never regenerated over the user's work; AI may name pieces but never draws (ADR-002); undo moves from P2 to P1.

## Measurements

Machine: 4 cores of an Intel Xeon at 2.1 GHz, headless Chromium 158, **no GPU**. Repeat with the scripts in `packages/pattern-document/spike/` on the prototype branch.

**Canvas**, 4x CPU slowdown, all nodes visible, p95 frame time in ms (median of 3 runs). 16.7 is the best a 60 Hz screen allows.

| Nodes | Library     | First render | Drag  | Pan   | Zoom  |
| ----- | ----------- | ------------ | ----- | ----- | ----- |
| 300   | SVG + React | 128          | 16.8  | 16.8  | 16.8  |
| 300   | Konva       | 162          | 66.7  | 50.0  | 50.1  |
| 300   | PixiJS      | 974          | 50.0  | 33.4  | 33.4  |
| 1000  | SVG + React | 135          | 16.7  | 16.7  | 16.8  |
| 1000  | Konva       | 321          | 133.3 | 133.4 | 133.4 |
| 1000  | PixiJS      | 915          | 50.1  | 50.1  | 50.0  |
| 2000  | SVG + React | 174          | 16.8  | 16.7  | 33.4  |
| 2000  | Konva       | 399          | 233.3 | 233.3 | 216.6 |
| 2000  | PixiJS      | 1090         | 66.8  | 66.7  | 50.1  |

Our patterns have 22 to 104 nodes; 2000 is a stress case. SVG goes over the 33 ms limit once, by 0.4 ms (zoom at 2000), and no other option halves it, so the rule picks SVG. Pixi would do better with a real GPU, but it costs 155.7 kB gzip, and like Konva it paints pixels, so keyboard and screen-reader access needs a second layer of elements. In SVG each node is a focusable button with a name; arrows move it 1 mm, Shift and arrow 10 mm.

**Seam allowance**, 12 shapes (correct: closed, no crossing, within 0.1 mm, one allowance per edge):

| Option                          | Correct      | Curves kept                    |
| ------------------------------- | ------------ | ------------------------------ |
| `offsetPath` alone              | 8 of 12      | yes                            |
| **`offsetPath` + own clean-up** | **12 of 12** | **yes**                        |
| Clipper2 offset                 | 10 of 12     | no                             |
| Our raw offset + Clipper2 union | 12 of 12     | no, up to 2314 straight pieces |
| `paperjs-offset`                | 6 of 12      | yes                            |
| `bezier-js`                     | 2 of 12      | yes                            |

On 2000 random wild shapes the clean-up gave a cut line for 1995, none with a crossing, and the largest area difference from Clipper2 was 0.24%. The other 5 gave none; the page then says so, and P2b must also refuse the export (the prototype does not). On 2052 node moves in real patterns the slowest piece took 12.4 ms and a whole document 14 ms (target 50 ms).

**Photo scale**, error on a 500 mm length, p95, corners clicked within 1 px, tilt 0 to 30 degrees:

| What is known in the photo                            | Error (mm)              |
| ----------------------------------------------------- | ----------------------- |
| Two-point scale, camera tilted 0 / 2 / 5 / 10 degrees | 1.4 / 5.9 / 13.9 / 29.9 |
| One A4 sheet beside the piece                         | 5.5 to 6.3              |
| One A3 sheet beside the piece                         | 3.2 to 3.7              |
| **Two loose A4 sheets at opposite ends**              | **1.1 to 1.3**          |
| A rectangle around the piece, 80 x 70 cm              | 0.8 to 1.0              |

The 2 mm target therefore needs **two A4 sheets or a rectangle around the piece**; one A4 sheet misses it. Clicks 3 px off triple the error, so the corner tool needs a magnifier. Two points are only good for a flat scan.

**Tracing**, 12-megapixel synthetic photos: own code 1.0 kB and 0.67 mm largest error; OpenCV.js 3.76 MB gzip and 0.62 mm. Both fail on patterned cloth (about 450 mm), so the tool must ask for a plain background.

**Import and export:** our own SVG and PDF came back with all 9 cut lines (SVG within 0.009 mm; the 100 mm square of the PDF measured 100.000 mm). Both DXF libraries read lines, splines, bulges and blocks, and neither converts `$INSUNITS`; `dxf` also places blocks for us. A seed dress opened as a document, edited and exported through the unchanged A4 and A0 builders with a 100.000 mm test square. Twelve pattern and size combinations made the round trip with identical stitch lines.

**Size:** the editor page adds 10.3 kB gzip to the shared shell (budget 60 kB); geometry, PDF and tracing load only in workers.

## Licences

Read from `package.json` and the licence file inside each pinned package.

| Licence    | Packages                                                                                                                                                                                   |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| MIT        | `konva`, `react-konva`, `pixi.js`, `fabric`, `paper`, `paperjs-offset`, `bezier-js` (no licence file in the package), `dxf`, `dxf-parser`, `@tarikjabiri/dxf`, `svgpath`, `zundo`, `immer` |
| BSL-1.0    | `clipper2-ts`, `clipper2-wasm` (no licence file in the package)                                                                                                                            |
| Apache-2.0 | `pdfjs-dist`, `@techstark/opencv-js`                                                                                                                                                       |

All allow a closed product. One trap: `pdfjs-dist` ships Liberation Sans fonts in `standard_fonts/` under **GPLv2 with exceptions**. We read geometry and need no fonts, so that folder is never copied or served. Valentina, Seamly2D and any other GPL or AGPL code are ideas only: no code, no translation of code.

**Alternatives rejected:**

- **A ready-made pattern editor library:** none of the candidates is one. Konva, Pixi, Fabric and Paper draw shapes; the pattern part (seams, allowances, notches, grain, true size) is ours either way. The open-source full editors we know (Valentina, Seamly2D) are GPL desktop programs.
- **Konva, PixiJS, Fabric.js:** slower here, larger, and access needs a second layer. Fabric was compared on paper only.
- **Clipper2 for the cut line:** exact, but it returns straight pieces, so every curve would have to be rebuilt.
- **`zundo`, Immer patches:** undo is a swap of two document references; both add more than they replace.
- **OpenCV.js:** no better than 1 kB of our own code on these photos.
- **Tracing in Python (`services/sim`):** needs a paid host before the beta (ADR-022), and the photo would leave the device.
- **`dxf-parser`:** last published 2022 and leaves block placement to us. **`@tarikjabiri/dxf`:** 24.7 kB to write lines and text we can write ourselves.
- **Extending `DesignSpec` or `PatternResult`:** the first cannot hold a free shape; the second names edges by index, so one new node would move every seam after it.

## Known limits

- Photos were synthetic and phones emulated. A real photo, a real phone, a pen and Safari are **not measured**: [test cases](../test-cases/ui/541-pattern-editor-spike.md).
- Lens distortion is not corrected. With a mild one (k1 = 0.005) two A4 sheets give 2.9 mm and a rectangle 1.8 mm.
- The clean-up closes hem corners with a mitre, not mirrored like `offsetPath` does.
- Common AAMA DXF layers (1 boundary, 8 internal, 14 sew line) are described in a [public summary](https://fabricesalvaire.github.io/Patro/resources/file-format/dxf-astm.html) of ASTM D6673; notch and grain layers were not confirmed, and [ASTM withdrew the standard in 2019](https://store.astm.org/d6673-10.html). P2d must check them with a real file from a cutting shop.
- `placeLabelsStep` reads `ctx.spec`, so labels of a drawn piece need a small refactor in P1a. `meta.category` has no value for trousers; P1a proposes `other` after listing its consumers.
- Existing gap, not from this work: `PatternScene` has no `marks`, so the PDF omits pleat, gather and button marks that the SVG prints. P2b closes it.

## Differences from the approved board

- **Scale step:** the board offers two points first and four corners as an option. The numbers say the opposite, so four corners come first and two points are for scans.
- **Phone:** floating bars cover the drawing on a phone (one hid the end of a line in the prototype), and 44 px touch areas of close nodes overlap at full view. P1c puts bars outside the canvas and needs a phone board.

## Phases

Issues are created only after Merna approves this list; each screen is shown to her first.

| Phase | Content                                                                       | Depends on |
| ----- | ----------------------------------------------------------------------------- | ---------- |
| P1a   | Schema, `packages/pattern-document`, adapter, `migrate`, commands and history | this ADR   |
| P1b   | Storage, versions, autosave (tables beside `pattern_versions`, RLS, API)      | P1a        |
| P1c   | Editor screen: open our pattern, move nodes, undo, export through the worker  | P1a        |
| P1d   | SVG import, with a security review of hostile files                           | P1c        |
| P2a   | Drawing tools, snapping, guides, layers                                       | P1c        |
| P2b   | Seam allowance clean-up, notches, grain, marks (also in the PDF)              | P1c        |
| P2c   | Darts, mirror, slash and spread                                               | P2a        |
| P2d   | PDF and DXF import, DXF export                                                | P1d        |
| P3a   | Photo layer, scale from two A4 sheets or a rectangle, measuring               | P1c        |
| P3b   | Tracing a photo into a piece                                                  | P3a        |
| P4    | Variables from the client's measurements                                      | P2         |
| P5    | Size grading                                                                  | P4         |

**Revisit when:** a real phone drops below 30 frames a second on a real pattern; a user document passes 2000 nodes; or real photos miss 2 mm with two A4 sheets.

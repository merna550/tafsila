# Pattern editor boards

Six boards from Merna's [design canvas](https://claude.ai/artifact/LgFX4mrzubkCHfDyPeSftk), copied on 2026-12-29 and 2026-12-30 (issue #550). Look at `renders/<Board>.desktop.png` before reading the markup.

| Board          | What it is                                                                                                                                    | Used by                                            |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `EditorPro`    | The workspace: menus, toolbar, pieces, drawing window, properties. Dark first; `EditorPro.light` is its light theme                           | P1c (#550)                                         |
| `EditorMobile` | The editor at 390 px, the versions panel, the conflict question, the five save states and the line about saving, on a phone and a wide screen | #550, #575                                         |
| `EditorDraw`   | Drawing in progress, the Layers tab, guides; the lower half is the SVG import                                                                 | #552, #551                                         |
| `DrawStyle`    | Line kinds, nodes and handles, snap signs. The reference for the editor, the PDF and the SVG                                                  | P1c, P2a, P2b                                      |
| `Editor`       | An earlier screen, kept for the photo layer, scale and measuring                                                                              | P3a                                                |
| `EditorStart`  | Four ways to start a pattern                                                                                                                  | [#543](../../decisions/543-editor-start-screen.md) |

What differs from `EditorMobile`: [decision 550a](../../decisions/550a-editor-phone.md). The shipped wide screen differs in a few colours, sizes and words: [decision 550](../../decisions/550-editor-screen.md).

What differs from `EditorDraw` in drawing, layers and guides: [the plan of #552](../../plans/552-drawing-tools.md#deviations).

Build with the tokens of the `editor` group in [`tokens.json`](../../design-system/tokens.json), never with a board's hex values. Line weights and dashes are in `packages/engine/src/render/line-style.ts`.

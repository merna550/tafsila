# Pattern editor boards

Four boards from Merna's [design canvas](https://claude.ai/artifact/LgFX4mrzubkCHfDyPeSftk), copied on 2026-12-29 (issue #550). Look at `renders/<Board>.desktop.png` before reading the markup.

| Board         | What it is                                                                                                          | Used by                                            |
| ------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `EditorPro`   | The workspace: menus, toolbar, pieces, drawing window, properties. Dark first; `EditorPro.light` is its light theme | P1c (#550)                                         |
| `DrawStyle`   | Line kinds, nodes and handles, snap signs. The reference for the editor, the PDF and the SVG                        | P1c, P2a, P2b                                      |
| `Editor`      | An earlier screen, kept for the photo layer, scale and measuring                                                    | P3a                                                |
| `EditorStart` | Four ways to start a pattern                                                                                        | [#543](../../decisions/543-editor-start-screen.md) |

The phone board is not drawn yet, and neither are the versions sheet and the conflict dialog of [decision 575](../../decisions/575-editor-saving.md), which are built from the shared parts. The shipped screen differs in a few colours, sizes and words: [decision 550](../../decisions/550-editor-screen.md).

Build with the tokens of the `editor` group in [`tokens.json`](../../design-system/tokens.json), never with a board's hex values. Line weights and dashes are in `packages/engine/src/render/line-style.ts`.

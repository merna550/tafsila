/** The tools of the editor's toolbar, in the order of the approved board. */
import type { EditorTool } from "./types";

/** Every tool of the board; the ones without `tool` arrive with later phases and are shown switched off. */
export interface ToolEntry {
  /** Message key under `patternEditor.tools` and name of its icon. */
  readonly key: ToolKey;
  /** The key that picks it, printed in the hint. */
  readonly shortcut?: string;
  /** What it switches on; absent when it is not built yet. */
  readonly tool?: EditorTool;
}

/** Names of the tools. */
export type ToolKey =
  | "select"
  | "nodes"
  | "rotate"
  | "polygon"
  | "rectangle"
  | "circle"
  | "curve"
  | "line"
  | "dart"
  | "allowance"
  | "notch"
  | "grain"
  | "mirror"
  | "text"
  | "measure";

/** The tools in groups; a line is drawn between two groups. */
export const TOOL_GROUPS: readonly (readonly ToolEntry[])[] = [
  [
    { key: "select", shortcut: "V", tool: "select" },
    { key: "nodes", shortcut: "A", tool: "nodes" },
    { key: "rotate", tool: "rotate" },
  ],
  [
    { key: "polygon", shortcut: "P", tool: "polygon" },
    { key: "rectangle", tool: "rectangle" },
    { key: "circle", tool: "circle" },
    { key: "curve", shortcut: "B", tool: "curve" },
    { key: "line", shortcut: "L", tool: "line" },
  ],
  [
    { key: "dart" },
    { key: "allowance" },
    { key: "notch" },
    { key: "grain" },
    { key: "mirror" },
    { key: "text" },
  ],
  [{ key: "measure" }],
];

/** The tools the phone keeps in the sheet of its "Draw" button: turning a piece, and everything that draws. */
export const PHONE_DRAW_TOOLS = TOOL_GROUPS.flat().filter(
  (entry): entry is ToolEntry & { readonly tool: EditorTool } =>
    entry.tool !== undefined && entry.tool !== "select" && entry.tool !== "nodes",
);

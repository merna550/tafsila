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
    { key: "rotate" },
  ],
  [{ key: "polygon" }, { key: "rectangle" }, { key: "circle" }, { key: "curve" }, { key: "line" }],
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

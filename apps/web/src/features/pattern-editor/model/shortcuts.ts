/**
 * Keys of the editor. Letters are read by their place on the keyboard (`event.code`), so V works while the Arabic
 * layout is on (decision 550).
 */
import type { EditorTool } from "./types";

/** What a key press asks for. */
export type ShortcutAction =
  | { readonly type: "tool"; readonly tool: EditorTool }
  | { readonly type: "undo" | "redo" | "save" | "delete" | "escape" | "finish" | "place" }
  | { readonly type: "nudge"; readonly dx: number; readonly dy: number };

/** The parts of a key event that are read. */
export type KeyInfo = Pick<KeyboardEvent, "code" | "key" | "ctrlKey" | "metaKey" | "shiftKey" | "altKey">;

/** One arrow press, in mm. */
const NUDGE_MM = 1;
/** One arrow press with Shift, in mm. */
const BIG_NUDGE_MM = 10;

/** Direction of each arrow; the canvas never mirrors, so right is right in Arabic too. */
const ARROWS: Readonly<Record<string, readonly [number, number]>> = {
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
  ArrowDown: [0, 1],
  ArrowUp: [0, -1],
};

/** Keys that work alone. */
const PLAIN: Readonly<Record<string, ShortcutAction>> = {
  KeyV: { type: "tool", tool: "select" },
  KeyA: { type: "tool", tool: "nodes" },
  KeyP: { type: "tool", tool: "polygon" },
  KeyB: { type: "tool", tool: "curve" },
  KeyL: { type: "tool", tool: "line" },
  Enter: { type: "finish" },
  NumpadEnter: { type: "finish" },
  Space: { type: "place" },
  Delete: { type: "delete" },
  Backspace: { type: "delete" },
  Escape: { type: "escape" },
};

/**
 * Reads a key pressed with Ctrl or Cmd.
 *
 * @param e - The key event.
 * @returns Undo, redo, save or null.
 */
function commandShortcut(e: KeyInfo): ShortcutAction | null {
  if (e.code === "KeyZ") return { type: e.shiftKey ? "redo" : "undo" };
  if (e.shiftKey) return null;
  if (e.code === "KeyS") return { type: "save" };
  return e.code === "KeyY" ? { type: "redo" } : null;
}

/**
 * Reads a key press.
 *
 * @param e - The key event.
 * @returns What it asks for, or null when the editor does not use it.
 */
export function shortcutOf(e: KeyInfo): ShortcutAction | null {
  if (e.altKey) return null;
  if (e.ctrlKey || e.metaKey) return commandShortcut(e);
  const arrow = ARROWS[e.key];
  if (arrow) {
    const step = e.shiftKey ? BIG_NUDGE_MM : NUDGE_MM;
    return { type: "nudge", dx: arrow[0] * step, dy: arrow[1] * step };
  }
  return e.shiftKey ? null : (PLAIN[e.code] ?? null);
}

/** Places where a key belongs to what has the focus: text, menus and dialogs. */
const OWN_KEYS =
  "input, textarea, select, [contenteditable], [role='menu'], [role='dialog'], [role='listbox']";

/**
 * Whether a key press belongs to a field, a menu or a dialog.
 *
 * @param target - Where the event started.
 * @returns True when the editor must leave the key alone.
 */
export function ownsKeys(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(OWN_KEYS) !== null;
}

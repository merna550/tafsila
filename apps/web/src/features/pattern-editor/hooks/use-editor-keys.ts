"use client";
/** Hook with the keyboard of the editor: tools, undo and saving work everywhere, moving and deleting on the canvas. */
import { useCallback, useEffect, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { nudgeCommand, wholeOf } from "../model/editor-state";
import { ownsKeys, shortcutOf, type ShortcutAction } from "../model/shortcuts";
import { useEditorStore } from "./use-editor-store";
import type { MenuActions } from "./use-editor-menus";

/**
 * Runs an action that works wherever the focus is.
 *
 * @param action - The action.
 * @param save - Saves now.
 * @returns True when it was one of those.
 */
function runAnywhere(action: ShortcutAction, save: () => void): boolean {
  const { undo, redo, setTool } = useEditorStore.getState();
  if (action.type === "undo") undo();
  else if (action.type === "redo") redo();
  else if (action.type === "save") save();
  else if (action.type === "tool") setTool(action.tool);
  else return false;
  return true;
}

/**
 * Lets go of the node or edge first, and of the piece on the next press.
 *
 * @returns True when something was let go.
 */
function letGo(): boolean {
  const { selection, select } = useEditorStore.getState();
  if (!selection) return false;
  const isPart = selection.nodeId !== undefined || selection.edgeId !== undefined;
  select(isPart ? wholeOf(selection) : null);
  return true;
}

/**
 * Runs an action that needs the canvas.
 *
 * @param action - The action.
 * @param removeChosen - Removes what is chosen.
 * @returns False when nothing is chosen, so the key can move the view.
 */
function runOnCanvas(action: ShortcutAction, removeChosen: () => boolean): boolean {
  const { history, selection, run } = useEditorStore.getState();
  if (action.type === "escape") return letGo();
  if (action.type === "delete") return removeChosen();
  if (action.type !== "nudge" || !history) return false;
  const command = nudgeCommand(history.present, selection, { x: action.dx, y: action.dy });
  if (command) run(command);
  return command !== null;
}

/**
 * Listens for the shortcuts.
 *
 * @param actions - The shared edits and saving.
 * @returns The key handler of the canvas; it returns true when it used the key.
 */
export function useEditorKeys({
  removeChosen,
  save,
}: Pick<MenuActions, "removeChosen" | "save">): (e: ReactKeyboardEvent<HTMLElement>) => boolean {
  useEffect(() => {
    /**
     * Runs the actions that work everywhere.
     *
     * @param e - The key event.
     */
    const press = (e: KeyboardEvent): void => {
      const action = e.defaultPrevented || ownsKeys(e.target) ? null : shortcutOf(e);
      if (action && runAnywhere(action, save)) e.preventDefault();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [save]);
  return useCallback(
    (e) => {
      const action = shortcutOf(e.nativeEvent);
      if (!action || !runOnCanvas(action, removeChosen)) return false;
      e.preventDefault();
      return true;
    },
    [removeChosen],
  );
}

"use client";
/** Hook with the keyboard of the editor: tools, undo and saving work everywhere, moving and deleting on the canvas. */
import { useCallback, useEffect, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { nudgeCommand } from "../model/editor-state";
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
  select(isPart ? { pieceId: selection.pieceId } : null);
  return true;
}

/**
 * Runs an action that needs the canvas.
 *
 * @param action - The action.
 * @param removeNode - Removes the chosen node.
 * @returns False when nothing is chosen, so the key can move the view.
 */
function runOnCanvas(action: ShortcutAction, removeNode: () => void): boolean {
  const { history, selection, run } = useEditorStore.getState();
  if (action.type === "escape") return letGo();
  if (action.type === "delete") {
    if (!selection?.nodeId) return false;
    removeNode();
    return true;
  }
  if (action.type !== "nudge" || !history) return false;
  const command = nudgeCommand(history.present, selection, { x: action.dx, y: action.dy });
  if (command) run(command);
  return command !== null;
}

/**
 * Listens for the shortcuts.
 *
 * @param canEdit - False while the screen only shows.
 * @param actions - The shared edits and saving.
 * @returns The key handler of the canvas; it returns true when it used the key.
 */
export function useEditorKeys(
  canEdit: boolean,
  { removeNode, save }: Pick<MenuActions, "removeNode" | "save">,
): (e: ReactKeyboardEvent<HTMLElement>) => boolean {
  useEffect(() => {
    if (!canEdit) return;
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
  }, [canEdit, save]);
  return useCallback(
    (e) => {
      const action = canEdit ? shortcutOf(e.nativeEvent) : null;
      if (!action || !runOnCanvas(action, removeNode)) return false;
      e.preventDefault();
      return true;
    },
    [canEdit, removeNode],
  );
}

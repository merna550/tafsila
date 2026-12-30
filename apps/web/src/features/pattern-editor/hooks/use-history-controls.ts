"use client";
/** Hook that gives undo and redo with whether there is anything to do. */
import type { HistoryControls } from "../model/types";
import { useEditorStore } from "./use-editor-store";

/**
 * Reads the history of the open document.
 *
 * @returns The two actions and their state.
 */
export function useHistoryControls(): HistoryControls {
  const canUndo = useEditorStore(
    (state) => (state.history?.past.length ?? 0) > 0 || (state.sketch?.points.length ?? 0) > 0,
  );
  const canRedo = useEditorStore((state) => (state.history?.future.length ?? 0) > 0);
  const { undo, redo } = useEditorStore.getState();
  return { canUndo, canRedo, undo, redo };
}

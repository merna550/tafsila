"use client";
/** Hook with the edits a menu, a key and the property panel share: remove a node, add one after it. */
import { useToast } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { newNodeId } from "../model/editor-state";
import { useEditorStore } from "./use-editor-store";

/** Half way to the next node. */
const HALF_WAY = 0.5;

/** The shared edits. */
export interface NodeActions {
  /** Removes the chosen node, or says why it cannot. */
  readonly removeNode: () => void;
  /** Adds a node half way to the next one, and chooses it. */
  readonly addNodeAfter: () => void;
}

/**
 * Gives the edits; they do nothing while no node is chosen.
 *
 * @returns Stable functions.
 */
export function useNodeActions(): NodeActions {
  const { showToast } = useToast();
  const t = useTranslations("patternEditor");
  return useMemo(
    () => ({
      removeNode() {
        const { history, selection, run } = useEditorStore.getState();
        if (!history || !selection?.nodeId) return;
        run({ type: "remove-node", payload: { pieceId: selection.pieceId, nodeId: selection.nodeId } });
        if (useEditorStore.getState().history === history)
          showToast({ title: t("nodeKept"), tone: "warning" });
      },
      addNodeAfter() {
        const { history, selection, run, select } = useEditorStore.getState();
        const piece = history?.present.pieces.find((p) => p.id === selection?.pieceId);
        if (!piece || !selection?.nodeId) return;
        const newId = newNodeId(piece);
        run({
          type: "insert-node",
          payload: { pieceId: piece.id, afterNodeId: selection.nodeId, t: HALF_WAY, newId },
        });
        select({ pieceId: piece.id, nodeId: newId });
      },
    }),
    [showToast, t],
  );
}

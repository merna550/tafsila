"use client";
/** Hook with the edits a menu, a key and the property panel share: remove what is chosen, add a node after the chosen one. */
import { useToast } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { newNodeId, removeCommand } from "../model/editor-state";
import { holderOf, selectionOf } from "../model/node-holder";
import { useEditorStore } from "./use-editor-store";

/** Half way to the next node. */
const HALF_WAY = 0.5;

/** The shared edits. */
export interface NodeActions {
  /** Removes the chosen node, piece, line or guide, or says why it cannot. Returns false when nothing is chosen. */
  readonly removeChosen: () => boolean;
  /** Adds a node half way to the next one, and chooses it. */
  readonly addNodeAfter: () => void;
}

/**
 * Gives the edits; they do nothing while nothing is chosen.
 *
 * @returns Stable functions.
 */
export function useNodeActions(): NodeActions {
  const { showToast } = useToast();
  const t = useTranslations("patternEditor");
  return useMemo(
    () => ({
      removeChosen() {
        const { history, selection, notice, run } = useEditorStore.getState();
        const command = removeCommand(selection);
        if (!history || !command) return false;
        run(command);
        const after = useEditorStore.getState();
        // A locked layer has its own notice.
        if (after.history === history && after.notice === notice)
          showToast({
            title: t(selection?.lineId === undefined ? "nodeKept" : "lineNodeKept"),
            tone: "warning",
          });
        return true;
      },
      addNodeAfter() {
        const { history, selection, run, select } = useEditorStore.getState();
        const holder = history && holderOf(history.present, selection);
        const index = holder?.nodes.findIndex((n) => n.id === selection?.nodeId) ?? -1;
        if (!holder || index < 0) return;
        // An open line has nothing after its last node, so the new one goes before it.
        const isLast = holder.shape === "open" && index === holder.nodes.length - 1;
        const afterNodeId = holder.nodes[isLast ? index - 1 : index]!.id;
        const newId = newNodeId(holder);
        run({ type: "insert-node", payload: { ...holder.target, afterNodeId, t: HALF_WAY, newId } });
        if (useEditorStore.getState().history !== history) select(selectionOf(holder.target, newId));
      },
    }),
    [showToast, t],
  );
}

"use client";
/** Hook that turns a tap into a choice, and a double click on a line into a new node. */
import { canvasToPiece, nearestSide } from "@tafsila/pattern-document";
import { useCallback, type RefObject } from "react";
import type { PxPoint, TapHandler, Viewport } from "@/shared/viewport";
import { newNodeId } from "../model/editor-state";
import { hitNode, hitRadiusPx, toCanvas } from "../model/hit-test";
import { holderOf, selectionOf } from "../model/node-holder";
import { edgeIdAt, guideIdAt, lineIdAt, pieceIdAt } from "../model/press-target";
import { useEditorStore } from "./use-editor-store";

/**
 * Chooses the guide, line or piece that is under a tap, or an edge of the piece that was chosen before; empty canvas
 * chooses nothing.
 *
 * @param target - The element under the tap.
 * @returns Nothing.
 */
function chooseAt(target: EventTarget | null): void {
  const { selection, select } = useEditorStore.getState();
  const [guideId, lineId] = [guideIdAt(target), lineIdAt(target)];
  if (guideId !== undefined) return select({ guideId });
  if (lineId !== undefined) return select({ lineId });
  const pieceId = pieceIdAt(target);
  const edgeId = edgeIdAt(target);
  if (pieceId === undefined) select(null);
  else if (edgeId !== undefined && selection?.pieceId === pieceId) select({ pieceId, edgeId });
  else select({ pieceId });
}

/**
 * Gives the two handlers.
 *
 * @param viewport - The current view.
 * @returns The tap handler, and the one that inserts a node at a place of the canvas.
 */
export function useCanvasTap(viewport: RefObject<Viewport>): {
  readonly onTap: TapHandler;
  readonly insertAt: (at: PxPoint) => void;
} {
  const onTap = useCallback<TapHandler>(
    (target, at, pointerType) => {
      const { history, selection, tool, select } = useEditorStore.getState();
      const holder = history && tool === "nodes" ? holderOf(history.present, selection) : null;
      // A handle belongs to the chosen node, so a tap on it changes nothing.
      const hit = holder && hitNode(holder, selection?.nodeId, viewport.current, { at, pointerType });
      if (holder && hit) select(selectionOf(holder.target, hit.node.id));
      else chooseAt(target);
    },
    [viewport],
  );
  const insertAt = useCallback(
    (at: PxPoint): void => {
      const { history, selection, tool, run, select } = useEditorStore.getState();
      const holder = history && tool === "nodes" ? holderOf(history.present, selection) : null;
      if (!holder) return;
      const vp = viewport.current;
      if (hitNode(holder, undefined, vp, { at, pointerType: "mouse" })) return;
      const own = canvasToPiece(holder.placement, toCanvas(vp, at));
      const { distanceMm, ...place } = nearestSide(holder, own, holder.shape);
      if (distanceMm * vp.zoom > hitRadiusPx("mouse")) return;
      const newId = newNodeId(holder);
      run({ type: "insert-node", payload: { ...holder.target, ...place, newId } });
      if (useEditorStore.getState().history !== history) select(selectionOf(holder.target, newId));
    },
    [viewport],
  );
  return { onTap, insertAt };
}

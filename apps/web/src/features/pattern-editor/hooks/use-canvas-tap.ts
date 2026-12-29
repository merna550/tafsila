"use client";
/** Hook that turns a tap into a choice, and a double click on a line into a new node. */
import { canvasToPiece, nearestSide } from "@tafsila/pattern-document";
import { useCallback, type RefObject } from "react";
import type { PxPoint, TapHandler, Viewport } from "@/shared/viewport";
import { newNodeId } from "../model/editor-state";
import { hitNode, hitRadiusPx, toCanvas } from "../model/hit-test";
import { edgeIdAt, pieceIdAt } from "../model/press-target";
import { useEditorStore } from "./use-editor-store";

/**
 * Chooses the piece that is under a tap, or its edge when the piece was chosen before; empty canvas chooses nothing.
 *
 * @param target - The element under the tap.
 */
function chooseAt(target: EventTarget | null): void {
  const { selection, select } = useEditorStore.getState();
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
      const piece = history?.present.pieces.find((p) => p.id === selection?.pieceId);
      const press = { at, pointerType };
      // A handle belongs to the chosen node, so a tap on it changes nothing.
      const hit =
        tool === "nodes" && piece ? hitNode(piece, selection?.nodeId, viewport.current, press) : null;
      if (piece && hit) select({ pieceId: piece.id, nodeId: hit.node.id });
      else chooseAt(target);
    },
    [viewport],
  );
  const insertAt = useCallback(
    (at: PxPoint): void => {
      const { history, selection, tool, run, select } = useEditorStore.getState();
      const piece = history?.present.pieces.find((p) => p.id === selection?.pieceId);
      if (tool !== "nodes" || !piece) return;
      const vp = viewport.current;
      if (hitNode(piece, undefined, vp, { at, pointerType: "mouse" })) return;
      const { distanceMm, ...place } = nearestSide(piece, canvasToPiece(piece.placement, toCanvas(vp, at)));
      if (distanceMm * vp.zoom > hitRadiusPx("mouse")) return;
      const newId = newNodeId(piece);
      run({ type: "insert-node", payload: { pieceId: piece.id, ...place, newId } });
      select({ pieceId: piece.id, nodeId: newId });
    },
    [viewport],
  );
  return { onTap, insertAt };
}

"use client";
/** Hook that turns a press on a piece, a node or a handle into a drag; one drag is one edit (FR-EDIT-03). */
import {
  applyCommand,
  canvasToPiece,
  type EditorCommand,
  pieceToCanvas,
  type Snap,
  snapPoint,
} from "@tafsila/pattern-document";
import type { DocumentPiece, PatternDocument, Point } from "@tafsila/schemas";
import { useCallback, type RefObject } from "react";
import type { DragSession, PressStart, PxPoint, Viewport } from "@/shared/viewport";
import { moveCommand } from "../model/editor-state";
import { hitNode, toCanvas, type NodeHit } from "../model/hit-test";
import { pieceIdAt } from "../model/press-target";
import { useEditorStore } from "./use-editor-store";

/** How close a dragged node must come to snap, in pixels. */
const SNAP_RADIUS_PX = 8;
/** The grid a node snaps to: the thin lines, in mm. */
const GRID_MM = 10;

/** Works out the edit for a place of the pointer. */
type DragStep = (at: PxPoint) => { readonly command: EditorCommand; readonly snap: Snap | null };

/**
 * A drag that shows each step as a draft and records the last one when it ends.
 *
 * @param doc - The document before the drag.
 * @param pieceId - The piece that changes.
 * @param step - Works out the edit.
 * @param onFirstMove - Called once, when the press became a drag.
 * @returns The session.
 */
function draftSession(
  doc: PatternDocument,
  pieceId: string,
  step: DragStep,
  onFirstMove: () => void,
): DragSession {
  const { setDraft, run } = useEditorStore.getState();
  let last: EditorCommand | null = null;
  return {
    move(at) {
      if (!last) onFirstMove();
      const { command, snap } = step(at);
      last = command;
      const piece = applyCommand(doc, command).pieces.find((p) => p.id === pieceId)!;
      setDraft({ piece, snap });
    },
    end() {
      if (last) run(last);
      setDraft(null);
    },
    cancel: () => setDraft(null),
  };
}

/**
 * Where a sign is on the canvas.
 *
 * @param piece - Its piece.
 * @param hit - The node or handle.
 * @returns The place in mm.
 */
function placeOf(piece: DocumentPiece, { node, part }: NodeHit): Point {
  return pieceToCanvas(piece.placement, part === "node" ? node.at : node[part]!);
}

/**
 * The steps of a node or handle drag. Only a node snaps: a handle is a direction, not a place on the pattern.
 *
 * @param doc - The document.
 * @param piece - The piece.
 * @param hit - What was pressed.
 * @param view - The view and the canvas place of the press.
 * @param view.viewport - The current view.
 * @param view.from - Where the pointer went down, in mm.
 * @returns The step function.
 */
function nodeStep(
  doc: PatternDocument,
  piece: DocumentPiece,
  hit: NodeHit,
  view: { readonly viewport: RefObject<Viewport>; readonly from: Point },
): DragStep {
  const start = placeOf(piece, hit);
  const target = { pieceId: piece.id, nodeId: hit.node.id };
  return (at) => {
    const vp = view.viewport.current;
    const now = toCanvas(vp, at);
    const place = { x: start.x + now.x - view.from.x, y: start.y + now.y - view.from.y };
    const { isSnapOn, isGridOn, hidden } = useEditorStore.getState();
    const snap =
      isSnapOn && hit.part === "node"
        ? snapPoint(doc, {
            ...target,
            at: place,
            radiusMm: SNAP_RADIUS_PX / vp.zoom,
            gridMm: isGridOn ? GRID_MM : null,
            hidden,
          })
        : null;
    return {
      command: moveCommand(target, hit.part, canvasToPiece(piece.placement, snap?.at ?? place)),
      snap,
    };
  };
}

/**
 * The steps of a piece drag.
 *
 * @param piece - The piece.
 * @param view - The view and the canvas place of the press.
 * @param view.viewport - The current view.
 * @param view.from - Where the pointer went down, in mm.
 * @returns The step function.
 */
function pieceStep(
  piece: DocumentPiece,
  view: { readonly viewport: RefObject<Viewport>; readonly from: Point },
): DragStep {
  const { x, y } = piece.placement;
  return (at) => {
    const now = toCanvas(view.viewport.current, at);
    const to = { x: x + now.x - view.from.x, y: y + now.y - view.from.y };
    return { command: { type: "move-piece", payload: { pieceId: piece.id, to } }, snap: null };
  };
}

/**
 * Gives the function that decides whether a press starts a drag.
 *
 * @param viewport - The current view.
 * @param canEdit - False while the screen only shows.
 * @returns The function for the gesture hook; null means that the press is not a drag.
 */
export function useCanvasDrag(
  viewport: RefObject<Viewport>,
  canEdit: boolean,
): (press: PressStart) => DragSession | null {
  return useCallback(
    (press) => {
      const { history, selection, tool, select } = useEditorStore.getState();
      if (!canEdit || !history) return null;
      const doc = history.present;
      const view = { viewport, from: toCanvas(viewport.current, press.at) };
      const id = tool === "nodes" ? selection?.pieceId : pieceIdAt(press.target);
      const piece = doc.pieces.find((p) => p.id === id);
      if (!piece) return null;
      if (tool === "select")
        return draftSession(doc, piece.id, pieceStep(piece, view), () => select({ pieceId: piece.id }));
      const hit = hitNode(piece, selection?.nodeId, viewport.current, press);
      if (!hit) return null;
      return draftSession(doc, piece.id, nodeStep(doc, piece, hit, view), () =>
        select({ pieceId: piece.id, nodeId: hit.node.id }),
      );
    },
    [viewport, canEdit],
  );
}

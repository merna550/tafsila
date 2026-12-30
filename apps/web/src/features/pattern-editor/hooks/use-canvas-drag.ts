"use client";
/** Hook that turns a press on a piece, a line, a guide, a node or a handle into a drag; one drag is one edit (FR-EDIT-03, FR-EDIT-06). */
import {
  applyCommand,
  canvasToPiece,
  type EditorCommand,
  isLocked,
  pieceMiddle,
  pieceToCanvas,
  type Snap,
  snapPieceToGuides,
  snapPoint,
} from "@tafsila/pattern-document";
import type { DocumentGuide, DocumentPiece, PatternDocument, Point } from "@tafsila/schemas";
import { useCallback, type RefObject } from "react";
import type { DragSession, PressStart, PxPoint, Viewport } from "@/shared/viewport";
import { moveCommand, ownDistance } from "../model/editor-state";
import { hitNode, toCanvas, type NodeHit } from "../model/hit-test";
import { holderOf, type NodeHolder, selectionOf } from "../model/node-holder";
import { guideIdAt, lineIdAt, pieceIdAt } from "../model/press-target";
import { GRID_MM, SNAP_RADIUS_PX, snapTargets } from "../model/sketch-place";
import { stepBetween } from "../model/sketch";
import type { Selection } from "../model/types";
import { useEditorStore } from "./use-editor-store";

/** Steps of a turn while Shift is held, in degrees. */
const TURN_STEP_DEG = 15;

/** Works out the edit for a place of the pointer. */
type DragStep = (at: PxPoint) => { readonly command: EditorCommand; readonly snap: Snap | null };

/** What every drag reads. */
interface DragView {
  /** The current view. */
  readonly viewport: RefObject<Viewport>;
  /** Where the pointer went down, on the canvas in mm. */
  readonly from: Point;
  /** Whether Shift is held. */
  readonly shift: RefObject<boolean>;
}

/**
 * How far the pointer moved since it went down.
 *
 * @param view - The view and the press.
 * @param at - The pointer in pixels.
 * @returns The distance in mm.
 */
function movedBy({ viewport, from }: DragView, at: PxPoint): Point {
  const now = toCanvas(viewport.current, at);
  return { x: now.x - from.x, y: now.y - from.y };
}

/**
 * A drag that shows each step as a draft and records the last one when it ends. What lies on a locked layer does not
 * move, and the page says why.
 *
 * @param doc - The document before the drag.
 * @param step - Works out the edit.
 * @param chosen - What the drag chooses.
 * @returns The session.
 */
export function draftSession(doc: PatternDocument, step: DragStep, chosen: Selection | null): DragSession {
  const { setDraft, run, select, refuse } = useEditorStore.getState();
  let last: EditorCommand | null = null;
  let isRefused = false;
  return {
    move(at) {
      if (isRefused) return;
      const { command, snap } = step(at);
      if (!last && chosen) select(chosen);
      if (isLocked(doc, command)) {
        isRefused = true;
        return refuse("locked");
      }
      last = command;
      setDraft({ doc: applyCommand(doc, command), snap });
    },
    end() {
      if (last) run(last);
      setDraft(null);
    },
    cancel: () => setDraft(null),
  };
}

/**
 * The steps of a node or handle drag. Only a node snaps: a handle is a direction, not a place on the pattern.
 *
 * @param doc - The document.
 * @param holder - The piece or line.
 * @param hit - What was pressed.
 * @param view - The view and the press.
 * @returns The step function.
 */
function nodeStep(doc: PatternDocument, holder: NodeHolder, hit: NodeHit, view: DragView): DragStep {
  const { target, placement } = holder;
  const { node, part } = hit;
  const start = pieceToCanvas(placement, part === "node" ? node.at : node[part]!);
  const moved = { ...target, nodeId: node.id };
  return (at) => {
    const by = movedBy(view, at);
    const place = { x: start.x + by.x, y: start.y + by.y };
    const { isSnapOn, isGridOn, areGuidesOn, hidden } = useEditorStore.getState();
    const snap =
      isSnapOn && part === "node"
        ? snapPoint(snapTargets(doc, areGuidesOn), {
            ...moved,
            at: place,
            radiusMm: SNAP_RADIUS_PX / view.viewport.current.zoom,
            gridMm: isGridOn ? GRID_MM : null,
            hidden,
          })
        : null;
    return { command: moveCommand(moved, part, canvasToPiece(placement, snap?.at ?? place)), snap };
  };
}

/**
 * The steps of a piece drag. The piece snaps to guides with any of its nodes.
 *
 * @param doc - The document.
 * @param piece - The piece.
 * @param view - The view and the press.
 * @returns The step function.
 */
function pieceStep(doc: PatternDocument, piece: DocumentPiece, view: DragView): DragStep {
  const { placement } = piece;
  return (at) => {
    const by = movedBy(view, at);
    const to = { x: placement.x + by.x, y: placement.y + by.y };
    const { isSnapOn, areGuidesOn } = useEditorStore.getState();
    const found =
      isSnapOn && areGuidesOn
        ? snapPieceToGuides(
            doc.guides,
            { ...piece, placement: { ...placement, ...to } },
            SNAP_RADIUS_PX / view.viewport.current.zoom,
          )
        : null;
    const place = found ? { x: to.x + found.by.x, y: to.y + found.by.y } : to;
    return {
      command: { type: "move-piece", payload: { pieceId: piece.id, to: place } },
      snap: found?.snap ?? null,
    };
  };
}

/**
 * The steps of a turn around the middle of the piece.
 *
 * @param piece - The piece.
 * @param view - The view and the press.
 * @returns The step function.
 */
function turnStep(piece: DocumentPiece, view: DragView): DragStep {
  const middle = pieceMiddle(piece);
  const startDeg = piece.placement.rotationDeg - stepBetween(middle, view.from).deg;
  return (at) => {
    const deg = startDeg + stepBetween(middle, toCanvas(view.viewport.current, at)).deg;
    const toDeg = view.shift.current ? Math.round(deg / TURN_STEP_DEG) * TURN_STEP_DEG : Math.round(deg);
    return { command: { type: "rotate-piece", payload: { pieceId: piece.id, toDeg } }, snap: null };
  };
}

/**
 * The steps of a guide drag, in whole millimetres. Over its ruler, before the edge of the canvas, the guide goes away.
 *
 * @param guide - The guide.
 * @param view - The view.
 * @returns The step function.
 */
function guideStep({ id: guideId, axis }: DocumentGuide, view: DragView): DragStep {
  return (at) => {
    const atMm = Math.round(toCanvas(view.viewport.current, at)[axis]);
    const command: EditorCommand =
      at[axis] < 0
        ? { type: "remove-guide", payload: { guideId } }
        : { type: "move-guide", payload: { guideId, atMm } };
    return { command, snap: null };
  };
}

/**
 * The drag of the select tool: the line, guide or piece under the press.
 *
 * @param doc - The document.
 * @param target - The element under the press.
 * @param view - The view and the press.
 * @returns The session, or null on empty canvas.
 */
function selectDrag(doc: PatternDocument, target: EventTarget | null, view: DragView): DragSession | null {
  const guide = doc.guides.find((g) => g.id === guideIdAt(target));
  if (guide) return draftSession(doc, guideStep(guide, view), { guideId: guide.id });
  const lineId = lineIdAt(target);
  if (lineId !== undefined) {
    const { placement } = holderOf(doc, { lineId })!;
    return draftSession(
      doc,
      (at) => ({
        command: { type: "move-line", payload: { lineId, by: ownDistance(placement, movedBy(view, at)) } },
        snap: null,
      }),
      { lineId },
    );
  }
  const piece = doc.pieces.find((p) => p.id === pieceIdAt(target));
  return piece ? draftSession(doc, pieceStep(doc, piece, view), { pieceId: piece.id }) : null;
}

/**
 * The drag of a node or handle of what is chosen.
 *
 * @param doc - The document.
 * @param press - The press.
 * @param view - The view and the press.
 * @returns The session, or null beside every node.
 */
function nodeDrag(doc: PatternDocument, press: PressStart, view: DragView): DragSession | null {
  const { selection } = useEditorStore.getState();
  const holder = holderOf(doc, selection);
  const hit = holder && hitNode(holder, selection?.nodeId, view.viewport.current, press);
  if (!holder || !hit) return null;
  return draftSession(doc, nodeStep(doc, holder, hit, view), selectionOf(holder.target, hit.node.id));
}

/**
 * Gives the function that decides whether a press starts a drag.
 *
 * @param viewport - The current view.
 * @param shift - Whether Shift is held.
 * @returns The function for the gesture hook; null means that the press is not a drag.
 */
export function useCanvasDrag(
  viewport: RefObject<Viewport>,
  shift: RefObject<boolean>,
): (press: PressStart) => DragSession | null {
  return useCallback(
    (press) => {
      const { history, selection, tool } = useEditorStore.getState();
      if (!history) return null;
      const doc = history.present;
      const view = { viewport, shift, from: toCanvas(viewport.current, press.at) };
      if (tool === "select") return selectDrag(doc, press.target, view);
      if (tool === "nodes") return nodeDrag(doc, press, view);
      if (tool !== "rotate") return null;
      // Around the piece counts too: a small piece has no room for the turn inside it.
      const id = pieceIdAt(press.target) ?? selection?.pieceId;
      const piece = doc.pieces.find((p) => p.id === id);
      return piece ? draftSession(doc, turnStep(piece, view), { pieceId: piece.id }) : null;
    },
    [viewport, shift],
  );
}

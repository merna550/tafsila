"use client";
/** Hook that turns presses, the moving pointer and keys into points while a drawing tool is on (FR-EDIT-06). */
import { useMemo, type RefObject } from "react";
import type { DragSession, PressStart, PxPoint, PxSize, Viewport } from "@/shared/viewport";
import { toCanvas, toScreen } from "../model/hit-test";
import { pieceIdOf } from "../model/node-holder";
import type { ShortcutAction } from "../model/shortcuts";
import { isShapeTool } from "../model/sketch";
import { placePoint, type PlacedPoint, type PointerPlace } from "../model/sketch-place";
import { useEditorStore } from "./use-editor-store";

/** A second click this close to the last point is the end of a double click, in pixels. */
const SAME_CLICK_PX = 6;

/** What the canvas hands its events to while something is drawn. */
export interface SketchGestures {
  /** Takes a press; null when no drawing tool is on. */
  readonly claim: (press: PressStart) => DragSession | null;
  /** Sets a point; false when no drawing tool is on. */
  readonly tap: (pointer: PointerPlace) => boolean;
  /** Shows the next point under a pointer that is not pressed; null when it left. */
  readonly hover: (pointer: PointerPlace | null) => void;
  /** Runs a key; false when the drawing does not use it. */
  readonly key: (action: ShortcutAction, size: PxSize) => boolean;
}

/**
 * The next point for a place of the pointer.
 *
 * @param viewport - The view.
 * @param pointer - The pointer.
 * @param isShift - Whether Shift is held.
 * @returns The point, or null when no drawing tool is on.
 */
function pointAt(viewport: Viewport, pointer: PointerPlace, isShift: boolean): PlacedPoint | null {
  const { history, sketch, selection, ...switches } = useEditorStore.getState();
  if (!history || !sketch) return null;
  const doc = history.present;
  return placePoint(
    doc,
    sketch,
    { viewport, pointer },
    { ...switches, isShift, pieceId: pieceIdOf(doc, selection) },
  );
}

/**
 * Sets a point, or closes the shape when it is the first one again.
 *
 * @param point - The point.
 */
function commit({ at, closes }: PlacedPoint): void {
  const { addPoint, finishSketch } = useEditorStore.getState();
  if (closes) finishSketch("closed");
  else addPoint({ at });
}

/**
 * The drag of a drawing tool: a rectangle or circle from corner to corner, a polygon point with its handles, or the
 * place of the next point under a finger.
 *
 * @param start - The point under the press.
 * @param follow - Works out the point for a later place of the pointer.
 * @param canvasAt - A place of the pointer in mm.
 * @returns The session.
 */
function sketchDrag(
  start: PlacedPoint,
  follow: (at: PxPoint) => PlacedPoint | null,
  canvasAt: (at: PxPoint) => PlacedPoint["at"],
): DragSession {
  const { setHover, stepBack } = useEditorStore.getState();
  const { tool, points } = useEditorStore.getState().sketch!;
  const isFirstCorner = isShapeTool(tool) && points.length === 0;
  const hasHandles = tool === "polygon";
  let isStarted = false;
  let last: PlacedPoint | null = null;
  /**
   * Whether the first corner of the shape is set; a locked layer refuses it.
   *
   * @returns True when there is something to stretch.
   */
  const hasCorner = (): boolean =>
    !isShapeTool(tool) || useEditorStore.getState().sketch?.points.length === 1;
  return {
    move(at) {
      if (isFirstCorner && !isStarted) commit(start);
      isStarted = true;
      if (start.closes) return setHover(start);
      if (hasHandles) return setHover({ at: start.at, out: canvasAt(at), snap: start.snap });
      if (!hasCorner()) return;
      last = follow(at);
      if (last) setHover(last);
    },
    end() {
      const { sketch, addPoint } = useEditorStore.getState();
      if (start.closes) commit(start);
      else if (hasHandles)
        addPoint({ at: start.at, ...(sketch?.hover?.out ? { out: sketch.hover.out } : {}) });
      else if (last && hasCorner()) commit(last);
      setHover(null);
    },
    cancel() {
      if (isFirstCorner && isStarted && hasCorner()) stepBack();
      setHover(null);
    },
  };
}

/**
 * Moves the cross of the keyboard. It starts at the last point, or in the middle of the view.
 *
 * @param by - The move in mm.
 * @param by.dx - Across.
 * @param by.dy - Down.
 * @param middle - The middle of the view, in mm.
 */
function moveCross(
  { dx, dy }: { readonly dx: number; readonly dy: number },
  middle: PlacedPoint["at"],
): void {
  const { sketch, setHover } = useEditorStore.getState();
  const from = sketch?.hover?.at ?? sketch?.points.at(-1)?.at ?? middle;
  setHover({ at: { x: from.x + dx, y: from.y + dy }, snap: null, isByKey: true });
}

/**
 * Takes the last point back, or puts the tool away when nothing is drawn.
 *
 * @returns True: Escape is always used while drawing.
 */
function goBack(): boolean {
  const { sketch, stepBack, setTool } = useEditorStore.getState();
  if (sketch && sketch.points.length > 0) stepBack();
  else setTool("select");
  return true;
}

/**
 * Sets a point at the cross. Space held for moving the view must not set one where the mouse happens to be.
 *
 * @returns True: Space never scrolls while something is drawn.
 */
function placeCross(): boolean {
  const { sketch, addPoint } = useEditorStore.getState();
  if (sketch?.hover?.isByKey) addPoint({ at: sketch.hover.at });
  return true;
}

/**
 * Runs a key while a drawing tool is on.
 *
 * @param action - What the key asks for.
 * @param middle - The middle of the view, in mm.
 * @returns False when the drawing does not use it.
 */
function runKey(action: ShortcutAction, middle: PlacedPoint["at"]): boolean {
  const { sketch, finishSketch } = useEditorStore.getState();
  if (!sketch) return false;
  const isDrawing = sketch.points.length > 0;
  switch (action.type) {
    case "nudge":
      moveCross(action, middle);
      return true;
    case "place":
      return placeCross();
    case "finish":
      if (isDrawing) finishSketch();
      return isDrawing;
    case "delete":
      return isDrawing && goBack();
    case "escape":
      return goBack();
    default:
      return false;
  }
}

/**
 * Gives the handlers.
 *
 * @param viewport - The current view.
 * @param shift - Whether Shift is held.
 * @returns Stable functions.
 */
export function useSketchGestures(viewport: RefObject<Viewport>, shift: RefObject<boolean>): SketchGestures {
  return useMemo(() => {
    /**
     * The next point for a pointer.
     *
     * @param pointer - The pointer.
     * @returns The point, or null.
     */
    const follow = (pointer: PointerPlace): PlacedPoint | null =>
      pointAt(viewport.current, pointer, shift.current);
    return {
      claim({ at, pointerType }) {
        const start = follow({ at, pointerType });
        if (!start) return null;
        return sketchDrag(
          start,
          (next) => follow({ at: next, pointerType }),
          (next) => toCanvas(viewport.current, next),
        );
      },
      tap(pointer) {
        const point = follow(pointer);
        if (!point) return false;
        const last = useEditorStore.getState().sketch?.points.at(-1);
        if (last) {
          const { x, y } = toScreen(viewport.current, last.at);
          if (Math.hypot(x - pointer.at.x, y - pointer.at.y) <= SAME_CLICK_PX) return true;
        }
        commit(point);
        return true;
      },
      hover(pointer) {
        const { sketch, setHover } = useEditorStore.getState();
        if (sketch && (pointer || sketch.hover)) setHover(pointer && follow(pointer));
      },
      key: (action, { width, height }) =>
        runKey(action, toCanvas(viewport.current, { x: width / 2, y: height / 2 })),
    };
  }, [viewport, shift]);
}

"use client";
/** The part of the editor's store that draws: points are added and taken back, and the end is one edit (FR-EDIT-06). */
import { pieceIdOf } from "../model/node-holder";
import { canStart, emptySketch, finishSketch, isShapeTool, shapeOf, type SketchPoint } from "../model/sketch";
import type { EditorState, SketchActions } from "../model/store-types";

/** Two points closer than this are the same one, in mm: a side without length cannot be cut. */
const SAME_POINT_MM = 0.1;

/**
 * Whether a point is where the last one is.
 *
 * @param last - The last point, if any.
 * @param next - The new one.
 * @returns True when it adds nothing.
 */
function isSamePlace(last: SketchPoint | undefined, next: SketchPoint): boolean {
  return last !== undefined && Math.hypot(last.at.x - next.at.x, last.at.y - next.at.y) < SAME_POINT_MM;
}

/**
 * Makes the drawing actions.
 *
 * @param set - Changes the store.
 * @param get - Reads it.
 * @returns The actions.
 */
export function sketchActions(
  set: (change: Partial<EditorState>) => void,
  get: () => EditorState,
): SketchActions {
  return {
    setHover: (hover) => {
      const { sketch } = get();
      if (sketch) set({ sketch: { ...sketch, hover } });
    },
    addPoint: (point) => {
      const { history, sketch, activeLayerId, refuse, finishSketch: finish } = get();
      if (!history || !sketch || isSamePlace(sketch.points.at(-1), point)) return;
      if (sketch.points.length === 0 && !canStart(history.present, sketch.tool, activeLayerId))
        return refuse("layerClosed");
      const points = [...sketch.points, point];
      set({ sketch: { ...sketch, points } });
      if (isShapeTool(sketch.tool) && points.length === 2) finish("closed");
    },
    stepBack: () => {
      const { sketch } = get();
      if (sketch) set({ sketch: { ...sketch, points: sketch.points.slice(0, -1) } });
    },
    finishSketch: (shape) => {
      const { history, sketch, activeLayerId, selection, isAutoClose, refuse, run, stepBack } = get();
      if (!history || !sketch) return;
      const doc = history.present;
      const made = finishSketch(doc, sketch, shape ?? shapeOf(sketch.tool, isAutoClose), {
        activeLayerId,
        pieceId: pieceIdOf(doc, selection),
      });
      if ("problem" in made) {
        // The second corner would stay without a way to set it again.
        if (isShapeTool(sketch.tool)) stepBack();
        return refuse(made.problem);
      }
      run(made.command);
      set({ selection: made.selection, sketch: { ...emptySketch(sketch.tool), hover: sketch.hover } });
    },
  };
}

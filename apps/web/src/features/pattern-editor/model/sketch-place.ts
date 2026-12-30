/** Where the next point of a drawing goes for a place of the pointer: on the first point, on a kept direction, or snapped (FR-EDIT-06). */
import { lockDirection, type Snap, snapPoint } from "@tafsila/pattern-document";
import type { PatternDocument, Point } from "@tafsila/schemas";
import type { PxPoint, Viewport } from "@/shared/viewport";
import { hitRadiusPx, toCanvas, toScreen } from "./hit-test";
import { drawnFrom, isShapeTool, type Sketch } from "./sketch";

/** How close a point must come to snap, in pixels. */
export const SNAP_RADIUS_PX = 8;
/** The grid that is snapped to: the thin lines, in mm. */
export const GRID_MM = 10;
/** Direction steps of the switch "angle 15°". */
const ANGLE_STEP_DEG = 15;
/** Direction steps while Shift is held. */
const SHIFT_STEP_DEG = 45;

/** The switches that change where a point goes. */
export interface PlaceOptions {
  /** Whether points snap. */
  readonly isSnapOn: boolean;
  /** Whether the grid is shown, and snapped to. */
  readonly isGridOn: boolean;
  /** Whether guides are shown, and snapped to. */
  readonly areGuidesOn: boolean;
  /** Whether directions keep to steps of 15 degrees. */
  readonly isAngleStepOn: boolean;
  /** Pieces hidden on this visit. */
  readonly hidden: ReadonlySet<string>;
  /** The piece the line is drawn on. */
  readonly pieceId: string | undefined;
  /** Whether Shift is held. */
  readonly isShift: boolean;
}

/** The pointer on the canvas. */
export interface PointerPlace {
  /** In container pixels. */
  readonly at: PxPoint;
  /** `touch`, `mouse` or `pen`. */
  readonly pointerType: string;
}

/** The next point. */
export interface PlacedPoint {
  /** On the canvas, in mm. */
  readonly at: Point;
  /** What it snapped to. */
  readonly snap: Snap | null;
  /** Whether it is the first point again, which closes the shape. */
  readonly closes: boolean;
}

/**
 * The document as it is snapped to: hidden guides are left out.
 *
 * @param doc - The document.
 * @param areGuidesOn - Whether guides are shown.
 * @returns The same document, or one without guides.
 */
export function snapTargets(doc: PatternDocument, areGuidesOn: boolean): PatternDocument {
  return areGuidesOn ? doc : { ...doc, guides: [] };
}

/**
 * The far corner of a square with the same longer side.
 *
 * @param from - The first corner.
 * @param to - The pointer.
 * @returns The corner.
 */
function squareCorner(from: Point, to: Point): Point {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const side = Math.max(Math.abs(dx), Math.abs(dy));
  return { x: from.x + (dx < 0 ? -side : side), y: from.y + (dy < 0 ? -side : side) };
}

/**
 * The place on a kept direction from the last point, when one is kept.
 *
 * @param sketch - What is drawn.
 * @param at - The pointer in mm.
 * @param options - Shift and the switch.
 * @returns The place, or null when every direction is free.
 */
function keptPlace({ tool, points }: Sketch, at: Point, options: PlaceOptions): Point | null {
  const last = points.at(-1)?.at;
  if (!last) return null;
  if (isShapeTool(tool)) return tool === "rectangle" && options.isShift ? squareCorner(last, at) : null;
  if (options.isShift) return lockDirection(last, at, SHIFT_STEP_DEG);
  return options.isAngleStepOn ? lockDirection(last, at, ANGLE_STEP_DEG) : null;
}

/**
 * Whether the pointer is on the first point of a line that can be closed.
 *
 * @param sketch - What is drawn.
 * @param viewport - The view.
 * @param pointer - The pointer.
 * @returns The first point, or null.
 */
function closingPoint({ tool, points }: Sketch, viewport: Viewport, pointer: PointerPlace): Point | null {
  const first = points[0]?.at;
  if (!first || points.length < 2 || isShapeTool(tool) || tool === "line") return null;
  const { x, y } = toScreen(viewport, first);
  const px = Math.hypot(x - pointer.at.x, y - pointer.at.y);
  return px <= hitRadiusPx(pointer.pointerType) ? first : null;
}

/**
 * What a point snaps to.
 *
 * @param doc - The document.
 * @param points - The points so far.
 * @param place - The pointer in mm, and how close it must be.
 * @param options - The switches.
 * @returns The snap, or null.
 */
function snapOf(
  doc: PatternDocument,
  points: Sketch["points"],
  place: { readonly at: Point; readonly radiusMm: number },
  { pieceId, areGuidesOn, isGridOn, hidden }: PlaceOptions,
): Snap | null {
  const from = drawnFrom(points);
  return snapPoint(snapTargets(doc, areGuidesOn), {
    ...place,
    ...(pieceId === undefined ? {} : { pieceId }),
    ...(from ? { from } : {}),
    drawn: points.slice(0, -1).map((point) => point.at),
    gridMm: isGridOn ? GRID_MM : null,
    hidden,
  });
}

/**
 * Works out the next point.
 *
 * @param doc - The document.
 * @param sketch - What is drawn.
 * @param view - The view, and the pointer in it.
 * @param view.viewport - The view.
 * @param view.pointer - The pointer.
 * @param options - The switches.
 * @returns The point.
 */
export function placePoint(
  doc: PatternDocument,
  sketch: Sketch,
  { viewport, pointer }: { readonly viewport: Viewport; readonly pointer: PointerPlace },
  options: PlaceOptions,
): PlacedPoint {
  const first = closingPoint(sketch, viewport, pointer);
  if (first) return { at: first, snap: { kind: "point", at: first, guides: [] }, closes: true };
  const at = toCanvas(viewport, pointer.at);
  const kept = keptPlace(sketch, at, options);
  if (kept) return { at: kept, snap: null, closes: false };
  const place = { at, radiusMm: SNAP_RADIUS_PX / viewport.zoom };
  const snap = options.isSnapOn ? snapOf(doc, sketch.points, place, options) : null;
  return { at: snap?.at ?? at, snap, closes: false };
}

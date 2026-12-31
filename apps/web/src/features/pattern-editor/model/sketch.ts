/** The state of something that is being drawn (FR-EDIT-06). Pure: the page keeps it, and nothing of it is saved before it is finished. */
import {
  circleNodes,
  type DrawnFrom,
  type EditorCommand,
  isOnPiece,
  layerToDrawOn,
  lineFromNodes,
  pieceFromNodes,
  type PathShape,
  rectangleNodes,
  type Snap,
  smoothNodes,
} from "@tafsila/pattern-document";
import type { DocumentLayer, DocumentNode, PatternDocument, Point } from "@tafsila/schemas";
import type { DrawTool, EditorTool, Selection } from "./types";

/** One point that was set. */
export interface SketchPoint {
  /** Its place on the canvas, in mm. */
  readonly at: Point;
  /** The handle towards the next point; the one before mirrors it. Only the polygon tool gives points handles. */
  readonly out?: Point;
}

/** Where the next point would be. */
export interface SketchHover extends SketchPoint {
  /** What it snapped to. */
  readonly snap: Snap | null;
  /** Whether the arrow keys put it there; only then does Space set it. */
  readonly isByKey?: boolean;
}

/** Something being drawn. A rectangle has two opposite corners, a circle its middle and a point on it. */
export interface Sketch {
  /** The tool. */
  readonly tool: DrawTool;
  /** The points so far. */
  readonly points: readonly SketchPoint[];
  /** The next point while the pointer or the keys show one. */
  readonly hover: SketchHover | null;
}

/** A finished drawing, or why there is none. */
export type FinishedSketch =
  | { readonly command: EditorCommand; readonly selection: Selection }
  | { readonly problem: "tooSmall" | "layerClosed" };

/** Tools that draw. */
const DRAW_TOOLS: ReadonlySet<EditorTool> = new Set(["polygon", "rectangle", "circle", "curve", "line"]);
/** Degrees in half a turn. */
const HALF_TURN_DEG = 180;
/** Degrees in a whole turn. */
const FULL_TURN_DEG = 360;

/**
 * Whether a tool draws something new.
 *
 * @param tool - The tool.
 * @returns True for a drawing tool.
 */
export function isDrawTool(tool: EditorTool): tool is DrawTool {
  return DRAW_TOOLS.has(tool);
}

/**
 * Whether a tool draws its whole shape from two points.
 *
 * @param tool - The tool.
 * @returns True for the rectangle and the circle.
 */
export function isShapeTool(tool: EditorTool): tool is "rectangle" | "circle" {
  return tool === "rectangle" || tool === "circle";
}

/**
 * Starts with nothing drawn.
 *
 * @param tool - The tool.
 * @returns The empty sketch.
 */
export function emptySketch(tool: DrawTool): Sketch {
  return { tool, points: [], hover: null };
}

/**
 * The nodes of some points.
 *
 * @param tool - The tool that drew them.
 * @param points - The points.
 * @param shape - Whether the last one joins the first one.
 * @returns The nodes on the canvas; none for a shape with one point.
 */
export function sketchNodes(
  tool: DrawTool,
  points: readonly SketchPoint[],
  shape: PathShape,
): DocumentNode[] {
  const places = points.map((point) => point.at);
  if (isShapeTool(tool)) {
    const [from, to] = places;
    if (!from || !to) return [];
    return tool === "rectangle"
      ? rectangleNodes(from, to)
      : circleNodes(from, Math.hypot(to.x - from.x, to.y - from.y));
  }
  if (tool === "curve") return smoothNodes(places, shape);
  return points.map(({ at, out }, i): DocumentNode => {
    const node = { id: `n${i}`, at };
    if (!out) return { ...node, type: "corner" };
    return { ...node, in: { x: 2 * at.x - out.x, y: 2 * at.y - out.y }, out, type: "symmetric" };
  });
}

/**
 * The length and direction from one point to the next.
 *
 * @param from - The last point.
 * @param to - The next one.
 * @returns The length in mm, and the direction in degrees: 0 to the right, clockwise on screen.
 */
export function stepBetween(from: Point, to: Point): { readonly mm: number; readonly deg: number } {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  return { mm: Math.hypot(dx, dy), deg: (Math.atan2(dy, dx) * HALF_TURN_DEG) / Math.PI };
}

/**
 * A direction as it is shown: whole degrees from 0 to 359, because a minus sign is easy to misread between Arabic words.
 *
 * @param deg - The direction.
 * @returns The degrees.
 */
export function shownDegrees(deg: number): number {
  return ((Math.round(deg) % FULL_TURN_DEG) + FULL_TURN_DEG) % FULL_TURN_DEG;
}

/**
 * The point at a length and a direction from another one.
 *
 * @param from - The last point.
 * @param mm - The length.
 * @param deg - The direction, as {@link stepBetween} gives it.
 * @returns The point.
 */
export function pointAfter(from: Point, mm: number, deg: number): Point {
  const angle = (deg * Math.PI) / HALF_TURN_DEG;
  return { x: from.x + mm * Math.cos(angle), y: from.y + mm * Math.sin(angle) };
}

/**
 * The last point with the direction in which the line arrives there, for the parallel and perpendicular signs.
 *
 * @param points - The points so far.
 * @returns It, or undefined before the first point.
 */
export function drawnFrom(points: readonly SketchPoint[]): DrawnFrom | undefined {
  const last = points.at(-1);
  if (!last) return undefined;
  if (last.out) return { at: last.at, sideDeg: stepBetween(last.at, last.out).deg };
  const before = points[points.length - 2];
  if (!before) return { at: last.at };
  return { at: last.at, sideDeg: stepBetween(before.out ?? before.at, last.at).deg };
}

/**
 * Whether what is drawn ends as a piece when nobody says otherwise.
 *
 * @param tool - The tool.
 * @param isAutoClose - The switch "close by itself" of the polygon.
 * @returns `closed` for a piece.
 */
export function shapeOf(tool: DrawTool, isAutoClose: boolean): PathShape {
  return isShapeTool(tool) || (tool === "polygon" && isAutoClose) ? "closed" : "open";
}

/** What a finished drawing depends on. */
export interface SketchContext {
  /** The chosen layer. */
  readonly activeLayerId: string | undefined;
  /** The piece an open line can belong to. */
  readonly pieceId: string | undefined;
}

/**
 * Whether the first point can be set: something that would be refused at the end is refused at the start.
 *
 * @param doc - The document.
 * @param tool - The tool.
 * @param activeLayerId - The chosen layer.
 * @returns False when every layer it could go on is locked or hidden.
 */
export function canStart(doc: PatternDocument, tool: DrawTool, activeLayerId: string | undefined): boolean {
  /**
   * Whether one kind of layer can take it.
   *
   * @param kind - The kind.
   * @returns True when there is such a layer.
   */
  const has = (kind: DocumentLayer["kind"]): boolean => layerToDrawOn(doc, kind, activeLayerId) !== null;
  if (tool === "line") return has("construction");
  return has("pieces") || (tool === "curve" && has("construction"));
}

/**
 * Turns the points into one edit: a closed line is a piece, an open one a line. A line that starts on the piece belongs
 * to it.
 *
 * @param doc - The document.
 * @param sketch - What was drawn.
 * @param shape - Whether it is closed.
 * @param context - The layer and the piece.
 * @returns The edit and what is chosen after it, or the problem.
 */
export function finishSketch(
  doc: PatternDocument,
  { tool, points }: Pick<Sketch, "tool" | "points">,
  shape: PathShape,
  context: SketchContext,
): FinishedSketch {
  const layer = layerToDrawOn(doc, shape === "closed" ? "pieces" : "construction", context.activeLayerId);
  if (!layer) return { problem: "layerClosed" };
  const nodes = sketchNodes(tool, points, shape);
  if (shape === "closed") {
    const piece = nodes.length < 2 ? null : pieceFromNodes(doc, nodes, layer.id);
    if (!piece) return { problem: "tooSmall" };
    return { command: { type: "add-piece", payload: { piece } }, selection: { pieceId: piece.id } };
  }
  if (nodes.length < 2) return { problem: "tooSmall" };
  const chosen = doc.pieces.find((piece) => piece.id === context.pieceId);
  const own = chosen && isOnPiece(chosen, nodes[0]!.at) ? chosen : undefined;
  const line = lineFromNodes(doc, nodes, layer.id, own);
  return { command: { type: "add-line", payload: { line } }, selection: { lineId: line.id } };
}

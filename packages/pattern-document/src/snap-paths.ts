/** What a point can snap to: the outlines and open lines of a document that are visible, on the canvas. */
import type { DocumentNode, PatternDocument, Point, Segment } from "@tafsila/schemas";
import { isLayerHidden } from "./layers";
import type { NodePath, PathShape } from "./node-edits";
import { nodesToOpenPath, nodesToPath } from "./outline";
import { type PiecePlacement, pieceToCanvas } from "./placement";

/** An outline or open line with its nodes on the canvas. */
export interface SnapPath extends NodePath {
  /** Whether the last node joins the first one. */
  readonly shape: PathShape;
  /** True for the piece or line that is being changed. */
  readonly isOwn: boolean;
  /** Index of the moved node, or -1. */
  readonly moved: number;
  /** Indexes of the moved node and its neighbours. */
  readonly touching: ReadonlySet<number>;
}

/** What is being moved or drawn. */
export interface MovedTarget {
  /** Its piece. */
  readonly pieceId?: string;
  /** Its open line. */
  readonly lineId?: string;
  /** The node. */
  readonly nodeId?: string;
  /** Pieces hidden on this visit. */
  readonly hidden?: ReadonlySet<string>;
}

/**
 * The moved node with its neighbours. An open line has none beyond its ends.
 *
 * @param moved - Index of the node, or -1.
 * @param count - Number of nodes.
 * @param shape - Whether the last node joins the first one.
 * @returns Their indexes.
 */
function touchingOf(moved: number, count: number, shape: PathShape): ReadonlySet<number> {
  if (moved < 0) return new Set();
  const around = [moved - 1, moved, moved + 1];
  if (shape === "closed") return new Set(around.map((i) => (i + count) % count));
  return new Set(around.filter((i) => i >= 0 && i < count));
}

/**
 * A node on the canvas.
 *
 * @param node - The node.
 * @param placement - Where its piece lies, or undefined when it is on the canvas already.
 * @returns The node with canvas positions.
 */
function onCanvas(node: DocumentNode, placement: PiecePlacement | undefined): DocumentNode {
  if (!placement) return node;
  /**
   * Turns an optional handle.
   *
   * @param p - The handle.
   * @returns It on the canvas.
   */
  const placed = (p: Point | undefined): Point | undefined => p && pieceToCanvas(placement, p);
  const [before, after] = [placed(node.in), placed(node.out)];
  return {
    ...node,
    at: pieceToCanvas(placement, node.at),
    ...(before ? { in: before } : {}),
    ...(after ? { out: after } : {}),
  };
}

/**
 * The outlines and lines a point can snap to. A piece hidden on this visit or lying on a hidden layer is left out with
 * its internal lines; what lies on a locked layer stays.
 *
 * @param doc - The document.
 * @param target - What is being moved or drawn.
 * @returns The paths on the canvas.
 */
export function snapPaths(doc: PatternDocument, target: MovedTarget): SnapPath[] {
  /**
   * Puts one path on the canvas.
   *
   * @param nodes - Its nodes.
   * @param shape - Whether it is closed.
   * @param isOwn - Whether it is the one being changed.
   * @param placement - Where its piece lies.
   * @returns The path.
   */
  const pathOf = (
    nodes: readonly DocumentNode[],
    shape: PathShape,
    isOwn: boolean,
    placement: PiecePlacement | undefined,
  ): SnapPath => {
    const moved = isOwn ? nodes.findIndex((n) => n.id === target.nodeId) : -1;
    const touching = touchingOf(moved, nodes.length, shape);
    return { nodes: nodes.map((n) => onCanvas(n, placement)), shape, isOwn, moved, touching };
  };
  const pieces = doc.pieces.filter((p) => !target.hidden?.has(p.id) && !isLayerHidden(doc, p.layerId));
  const placements = new Map(pieces.map((p) => [p.id, p.placement]));
  const lines = doc.lines.filter(
    (l) => !isLayerHidden(doc, l.layerId) && (l.pieceId === undefined || placements.has(l.pieceId)),
  );
  const isLineMoved = target.lineId !== undefined;
  return [
    ...pieces.map((p) => pathOf(p.nodes, "closed", !isLineMoved && p.id === target.pieceId, p.placement)),
    ...lines.map((l) =>
      pathOf(l.nodes, "open", l.id === target.lineId, l.pieceId ? placements.get(l.pieceId) : undefined),
    ),
  ];
}

/**
 * The sides of a path that do not touch the moved node.
 *
 * @param path - The path.
 * @returns The sides on the canvas.
 */
export function sidesOf({ nodes, shape, moved }: SnapPath): Segment[] {
  const sides = shape === "closed" ? nodesToPath(nodes) : nodesToOpenPath(nodes);
  if (moved < 0) return sides;
  // Side i starts at node i, so the moved node has the side with its own index and the one before it.
  const before = (moved + nodes.length - 1) % nodes.length;
  return sides.filter((_, i) => i !== moved && i !== before);
}

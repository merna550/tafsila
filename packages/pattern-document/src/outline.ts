/** Converts between document nodes and stitch-path segments. Pure data mapping: no geometry library, safe for the page. */
import type { DocumentNode, DocumentPiece, Path, Point, Segment } from "@tafsila/schemas";

/**
 * The segment between two neighbouring nodes: a line when neither has a handle on that side, else a cubic.
 *
 * @param from - Node the segment starts at.
 * @param to - Node it ends at.
 * @returns The segment.
 */
export function segmentBetween(from: DocumentNode, to: DocumentNode): Segment {
  if (!from.out && !to.in) return { kind: "line", from: from.at, to: to.at };
  return { kind: "cubic", from: from.at, c1: from.out ?? from.at, c2: to.in ?? to.at, to: to.at };
}

/**
 * The closed stitch path of a piece; segment i starts at node i.
 *
 * @param nodes - Nodes in drawing order.
 * @returns One segment per node.
 */
export function nodesToPath(nodes: readonly DocumentNode[]): Path {
  return nodes.map((node, i) => segmentBetween(node, nodes[(i + 1) % nodes.length]!));
}

/** Largest sideways gap, as a share of the handle length, for a node to count as smooth. */
const SMOOTH_SIN = 0.001;

/**
 * Whether the two handles of a node lie on one straight line on opposite sides of it.
 *
 * @param at - The node.
 * @param before - Handle towards the previous node.
 * @param after - Handle towards the next node.
 * @returns True for a smooth node.
 */
function isSmooth(at: Point, before: Point | undefined, after: Point | undefined): boolean {
  if (!before || !after) return false;
  const a = { x: at.x - before.x, y: at.y - before.y };
  const b = { x: after.x - at.x, y: after.y - at.y };
  const size = Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y);
  return size > 0 && a.x * b.x + a.y * b.y > 0 && Math.abs(a.x * b.y - a.y * b.x) <= SMOOTH_SIN * size;
}

/**
 * Nodes of a closed path, with ids `n0`, `n1`, … in path order.
 *
 * @param path - The closed stitch path.
 * @returns One node per segment.
 */
export function pathToNodes(path: Path): DocumentNode[] {
  return path.map((seg, i) => {
    const previous = path[(i + path.length - 1) % path.length]!;
    const handleIn = previous.kind === "cubic" ? previous.c2 : undefined;
    const handleOut = seg.kind === "cubic" ? seg.c1 : undefined;
    return {
      id: `n${i}`,
      at: seg.from,
      ...(handleIn ? { in: handleIn } : {}),
      ...(handleOut ? { out: handleOut } : {}),
      type: isSmooth(seg.from, handleIn, handleOut) ? "smooth" : "corner",
    };
  });
}

/**
 * SVG path data of a segment list; used by the page, so it holds no geometry.
 *
 * @param path - Segments in order.
 * @param closed - Whether to close the path.
 * @returns The `d` attribute.
 */
export function pathData(path: readonly Segment[], closed = true): string {
  const first = path[0];
  if (!first) return "";
  const body = path.map((s) =>
    s.kind === "line"
      ? `L${s.to.x} ${s.to.y}`
      : `C${s.c1.x} ${s.c1.y} ${s.c2.x} ${s.c2.y} ${s.to.x} ${s.to.y}`,
  );
  return `M${first.from.x} ${first.from.y}${body.join("")}${closed ? "Z" : ""}`;
}

/**
 * Position of a node in its piece.
 *
 * @param piece - The piece.
 * @param nodeId - The node id.
 * @returns The index, or -1.
 */
export function nodeIndex(piece: DocumentPiece, nodeId: string): number {
  return piece.nodes.findIndex((n) => n.id === nodeId);
}

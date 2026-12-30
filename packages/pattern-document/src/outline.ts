/** Converts between document nodes and stitch-path segments. Plain data mapping, so a page can use it too. */
import type { DocumentNode, Path, Point, Segment } from "@tafsila/schemas";

/** Largest sideways gap of two handles, as a share of their lengths, for an engine joint to open as a smooth node. */
const SMOOTH_SIN = 0.001;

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

/**
 * The path of an open line, from its first node to its last one.
 *
 * @param nodes - Nodes in drawing order.
 * @returns One segment less than there are nodes.
 */
export function nodesToOpenPath(nodes: readonly DocumentNode[]): Path {
  return nodes.slice(1).map((node, i) => segmentBetween(nodes[i]!, node));
}

/**
 * Whether the two handles of a node lie on one straight line on opposite sides of it.
 *
 * @param at - The node.
 * @param before - Handle towards the previous node.
 * @param after - Handle towards the next node.
 * @returns True for a smooth joint.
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

/**
 * Pure edits of the nodes of one outline or open line. Each returns the same object when it changes nothing or is not possible,
 * which is how the history knows that there is nothing to record (decision 548).
 */
import { add, distance, lerp, samePoint, scale, sub, subdivideCubic } from "@tafsila/engine/subdivide";
import {
  MIN_LINE_NODES,
  PATH_JOIN_TOLERANCE_MM,
  type Dart,
  type DocumentNode,
  type DocumentNodeType,
  type DocumentPiece,
  type Point,
} from "@tafsila/schemas";
import { segmentBetween } from "./outline";

/** Fewest nodes of an outline after a removal: two would leave most pieces without an area. */
const MIN_OUTLINE_NODES = 3;

/** Whether the last node joins the first one. */
export type PathShape = "closed" | "open";

/** Anything made of nodes in drawing order: a piece (closed) or an internal or construction line (open). */
export interface NodePath {
  /** The nodes. */
  readonly nodes: readonly DocumentNode[];
}

/** One of the two handles of a node. */
export type HandleSide = "in" | "out";

/** Where to insert a node. */
export interface NodeInsertion {
  /** The node before the new one. */
  readonly afterNodeId: string;
  /** Place on the side, from 0 (that node) to 1 (the next one), both excluded. */
  readonly t: number;
  /** Id of the new node; must be new in the piece or line. */
  readonly newId: string;
}

/**
 * True when two optional points have exactly the same coordinates.
 *
 * @param a - First point.
 * @param b - Second point.
 * @returns Whether they are equal.
 */
function equalPoints(a: Point | undefined, b: Point | undefined): boolean {
  return a === b || (a !== undefined && b !== undefined && a.x === b.x && a.y === b.y);
}

/**
 * Replaces one node by what a function makes of it.
 *
 * @param path - The piece or line.
 * @param nodeId - The node.
 * @param change - Returns the new node.
 * @returns The new piece or line, or the same one when the node is unknown or did not change.
 */
function withNode<T extends NodePath>(
  path: T,
  nodeId: string,
  change: (node: DocumentNode) => DocumentNode,
): T {
  const index = path.nodes.findIndex((n) => n.id === nodeId);
  const before = path.nodes[index];
  if (!before) return path;
  const after = change(before);
  const isSame =
    after.type === before.type &&
    equalPoints(after.at, before.at) &&
    equalPoints(after.in, before.in) &&
    equalPoints(after.out, before.out);
  return isSame ? path : { ...path, nodes: path.nodes.with(index, after) };
}

/**
 * Moves the legs of a dart that start at a point.
 *
 * @param dart - The dart.
 * @param at - The point, before it moves.
 * @param delta - How far it moves.
 * @returns The dart; the same object when no leg starts there.
 */
function withLegsOn(dart: Dart, at: Point, delta: Point): Dart {
  const [first, second] = dart.legs.map((leg) => samePoint(leg, at, PATH_JOIN_TOLERANCE_MM));
  if (!first && !second) return dart;
  const [a, b] = dart.legs;
  return { ...dart, legs: [first ? add(a, delta) : a, second ? add(b, delta) : b] };
}

/**
 * A node moved with its two handles.
 *
 * @param node - The node.
 * @param delta - How far, in mm.
 * @returns The new node.
 */
export function shiftedNode(node: DocumentNode, delta: Point): DocumentNode {
  return {
    ...node,
    at: add(node.at, delta),
    ...(node.in ? { in: add(node.in, delta) } : {}),
    ...(node.out ? { out: add(node.out, delta) } : {}),
  };
}

/**
 * Moves a node with its two handles.
 *
 * @param path - The piece or line.
 * @param nodeId - The node.
 * @param to - New position, in mm.
 * @returns The new piece or line.
 */
export function moveNode<T extends NodePath>(path: T, nodeId: string, to: Point): T {
  return withNode(path, nodeId, (node) => ({ ...shiftedNode(node, sub(to, node.at)), at: to }));
}

/**
 * Moves every dart leg that starts on a node with that node.
 *
 * @param before - The piece before the node moved.
 * @param after - The piece after it.
 * @param nodeId - The node.
 * @returns The new piece; the same one when the node did not move.
 */
export function withDartsMoved(before: DocumentPiece, after: DocumentPiece, nodeId: string): DocumentPiece {
  if (after === before) return after;
  const from = before.nodes.find((n) => n.id === nodeId)!.at;
  const delta = sub(after.nodes.find((n) => n.id === nodeId)!.at, from);
  return { ...after, darts: after.darts.map((dart) => withLegsOn(dart, from, delta)) };
}

/**
 * The point at a distance from a node, straight away from another point.
 *
 * @param at - The node.
 * @param from - The point to face away from; not on the node.
 * @param lengthMm - Distance from the node.
 * @returns The point.
 */
function oppositeOf(at: Point, from: Point, lengthMm: number): Point {
  return add(at, scale(sub(at, from), lengthMm / distance(at, from)));
}

/**
 * Moves one handle, or creates it on a straight side. The other handle turns with it on a smooth node and mirrors it
 * on a symmetric one.
 *
 * @param path - The piece or line.
 * @param nodeId - The node.
 * @param side - Which handle.
 * @param to - New position, in mm.
 * @returns The new piece or line.
 */
export function moveHandle<T extends NodePath>(path: T, nodeId: string, side: HandleSide, to: Point): T {
  return withNode(path, nodeId, (node) => {
    const other: HandleSide = side === "in" ? "out" : "in";
    const opposite = node[other];
    const moved = { ...node, [side]: to };
    if (node.type === "corner" || !opposite) return moved;
    const reachMm = distance(node.at, to);
    // A handle on its node has no direction: a symmetric partner collapses too, a smooth one keeps its place.
    if (reachMm === 0) return node.type === "symmetric" ? { ...moved, [other]: node.at } : moved;
    const lengthMm = node.type === "symmetric" ? reachMm : distance(node.at, opposite);
    return { ...moved, [other]: oppositeOf(node.at, to, lengthMm) };
  });
}

/**
 * Direction from one point to another.
 *
 * @param from - Start.
 * @param to - End.
 * @returns The unit vector, or a zero vector when the points are equal.
 */
function direction(from: Point, to: Point): Point {
  const length = distance(from, to);
  return length === 0 ? { x: 0, y: 0 } : scale(sub(to, from), 1 / length);
}

/**
 * The two handles of a node put on one line through it.
 *
 * @param node - The node; needs both handles.
 * @param type - `smooth` keeps the two lengths, `symmetric` gives both their mean.
 * @returns The node with its new type, or the same node when it has no two handles with a direction to line up.
 */
function linedUp(node: DocumentNode, type: "smooth" | "symmetric"): DocumentNode {
  if (!node.in || !node.out) return node;
  const inMm = distance(node.at, node.in);
  const outMm = distance(node.at, node.out);
  // The line halves the angle of the two handles; two handles on top of each other give no such line.
  const along = add(direction(node.in, node.at), direction(node.at, node.out));
  const tangent = direction(
    { x: 0, y: 0 },
    samePoint(along, { x: 0, y: 0 }) ? sub(node.out, node.at) : along,
  );
  if (tangent.x === 0 && tangent.y === 0) return node;
  const mean = (inMm + outMm) / 2;
  const [before, after] = type === "symmetric" ? [mean, mean] : [inMm, outMm];
  return {
    ...node,
    type,
    in: add(node.at, scale(tangent, -before)),
    out: add(node.at, scale(tangent, after)),
  };
}

/**
 * Changes how the handles of a node move together, and makes it true at once (decision 548, 7).
 *
 * @param path - The piece or line.
 * @param nodeId - The node.
 * @param type - The new type.
 * @returns The new piece or line; the same one for a smooth type on a node without two handles.
 */
export function setNodeType<T extends NodePath>(path: T, nodeId: string, type: DocumentNodeType): T {
  return withNode(path, nodeId, (node) => {
    if (node.type === type) return node;
    return type === "corner" ? { ...node, type } : linedUp(node, type);
  });
}

/**
 * A neighbour of an inserted node: its handle gets shorter, so a symmetric node becomes a smooth one.
 *
 * @param node - The neighbour.
 * @param side - The handle on the split side.
 * @param to - Its new position.
 * @returns The neighbour; unchanged when it has no handle there.
 */
function shortened(node: DocumentNode, side: HandleSide, to: Point): DocumentNode {
  if (!node[side]) return node;
  return { ...node, [side]: to, type: node.type === "symmetric" ? "smooth" : node.type };
}

/**
 * Inserts a node on the side after a node without changing the drawn line. Edges and notches point at ids, so they
 * stay where they are.
 *
 * @param path - The piece or line.
 * @param insertion - Where, and the new id.
 * @param shape - Whether the last node has a side after it.
 * @returns The new piece or line; the same one for an unknown node, a used or empty id, a place on a node, or after the
 * end of an open line.
 */
export function insertNode<T extends NodePath>(path: T, insertion: NodeInsertion, shape: PathShape): T {
  const { afterNodeId, t, newId } = insertion;
  const { nodes } = path;
  const index = nodes.findIndex((n) => n.id === afterNodeId);
  const before = nodes[index];
  const isUsable = newId !== "" && t > 0 && t < 1 && !nodes.some((n) => n.id === newId);
  if (!before || !isUsable || (shape === "open" && index === nodes.length - 1)) return path;
  const nextIndex = (index + 1) % nodes.length;
  const next = nodes[nextIndex]!;
  const side = segmentBetween(before, next);
  if (side.kind === "line") {
    const at = lerp(side.from, side.to, t);
    return { ...path, nodes: nodes.toSpliced(index + 1, 0, { id: newId, at, type: "corner" }) };
  }
  const { ab, abc, mid, bcd, cd } = subdivideCubic(side, t);
  const split = nodes
    .with(index, shortened(before, "out", ab))
    .with(nextIndex, shortened(next, "in", cd))
    .toSpliced(index + 1, 0, { id: newId, at: mid, in: abc, out: bcd, type: "smooth" });
  return { ...path, nodes: split };
}

/**
 * Removes a node; the line then runs between its neighbours with the handles they have.
 *
 * @param path - The piece or line.
 * @param nodeId - The node.
 * @param shape - An outline keeps at least 3 nodes, an open line 2.
 * @returns The new piece or line; the same one when the node is unknown or too few would be left.
 */
export function removeNode<T extends NodePath>(path: T, nodeId: string, shape: PathShape): T {
  const nodes = path.nodes.filter((n) => n.id !== nodeId);
  const fewest = shape === "closed" ? MIN_OUTLINE_NODES : MIN_LINE_NODES;
  return nodes.length === path.nodes.length || nodes.length < fewest ? path : { ...path, nodes };
}

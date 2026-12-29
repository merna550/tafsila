/**
 * Pure edits of the outline of one piece. Each returns the same object when it changes nothing or is not possible,
 * which is how the history knows that there is nothing to record (decision 548).
 */
import { add, distance, lerp, samePoint, scale, sub, subdivideCubic } from "@tafsila/engine/subdivide";
import {
  PATH_JOIN_TOLERANCE_MM,
  type Dart,
  type DocumentNode,
  type DocumentNodeType,
  type DocumentPiece,
  type Point,
} from "@tafsila/schemas";
import { segmentBetween } from "./outline";

/** Fewest nodes left after a removal: two would leave most pieces without an area. */
const MIN_NODES_AFTER_REMOVAL = 3;

/** One of the two handles of a node. */
export type HandleSide = "in" | "out";

/** Where to insert a node. */
export interface NodeInsertion {
  /** The node before the new one. */
  readonly afterNodeId: string;
  /** Place on the side, from 0 (that node) to 1 (the next one), both excluded. */
  readonly t: number;
  /** Id of the new node; must be new in the piece. */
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
 * @param piece - The piece.
 * @param nodeId - The node.
 * @param change - Returns the new node.
 * @returns The new piece, or the same one when the node is unknown or did not change.
 */
function withNode(
  piece: DocumentPiece,
  nodeId: string,
  change: (node: DocumentNode) => DocumentNode,
): DocumentPiece {
  const index = piece.nodes.findIndex((n) => n.id === nodeId);
  const before = piece.nodes[index];
  if (!before) return piece;
  const after = change(before);
  const isSame =
    after.type === before.type &&
    equalPoints(after.at, before.at) &&
    equalPoints(after.in, before.in) &&
    equalPoints(after.out, before.out);
  return isSame ? piece : { ...piece, nodes: piece.nodes.with(index, after) };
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
 * Moves a node with its two handles, and with it every dart leg that starts on it.
 *
 * @param piece - The piece.
 * @param nodeId - The node.
 * @param to - New position, in mm.
 * @returns The new piece.
 */
export function moveNode(piece: DocumentPiece, nodeId: string, to: Point): DocumentPiece {
  const node = piece.nodes.find((n) => n.id === nodeId);
  if (!node) return piece;
  const delta = sub(to, node.at);
  const moved = withNode(piece, nodeId, (n) => ({
    ...n,
    at: to,
    ...(n.in ? { in: add(n.in, delta) } : {}),
    ...(n.out ? { out: add(n.out, delta) } : {}),
  }));
  if (moved === piece) return piece;
  return { ...moved, darts: piece.darts.map((dart) => withLegsOn(dart, node.at, delta)) };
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
 * @param piece - The piece.
 * @param nodeId - The node.
 * @param side - Which handle.
 * @param to - New position, in mm.
 * @returns The new piece.
 */
export function moveHandle(piece: DocumentPiece, nodeId: string, side: HandleSide, to: Point): DocumentPiece {
  return withNode(piece, nodeId, (node) => {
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
 * @param piece - The piece.
 * @param nodeId - The node.
 * @param type - The new type.
 * @returns The new piece; the same one for a smooth type on a node without two handles.
 */
export function setNodeType(piece: DocumentPiece, nodeId: string, type: DocumentNodeType): DocumentPiece {
  return withNode(piece, nodeId, (node) => {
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
 * @param piece - The piece.
 * @param insertion - Where, and the new id.
 * @returns The new piece; the same one for an unknown node, a used or empty id, or a place on a node.
 */
export function insertNode(piece: DocumentPiece, insertion: NodeInsertion): DocumentPiece {
  const { afterNodeId, t, newId } = insertion;
  const index = piece.nodes.findIndex((n) => n.id === afterNodeId);
  const before = piece.nodes[index];
  const isUsable = newId !== "" && t > 0 && t < 1 && !piece.nodes.some((n) => n.id === newId);
  if (!before || !isUsable) return piece;
  const nextIndex = (index + 1) % piece.nodes.length;
  const next = piece.nodes[nextIndex]!;
  const side = segmentBetween(before, next);
  if (side.kind === "line") {
    const at = lerp(side.from, side.to, t);
    return { ...piece, nodes: piece.nodes.toSpliced(index + 1, 0, { id: newId, at, type: "corner" }) };
  }
  const { ab, abc, mid, bcd, cd } = subdivideCubic(side, t);
  const nodes = piece.nodes
    .with(index, shortened(before, "out", ab))
    .with(nextIndex, shortened(next, "in", cd))
    .toSpliced(index + 1, 0, { id: newId, at: mid, in: abc, out: bcd, type: "smooth" });
  return { ...piece, nodes };
}

/**
 * Removes a node; the line then runs between its neighbours with the handles they have.
 *
 * @param piece - The piece.
 * @param nodeId - The node.
 * @returns The new piece; the same one when an edge starts or ends at the node or too few nodes would be left.
 */
export function removeNode(piece: DocumentPiece, nodeId: string): DocumentPiece {
  const isUsed = piece.edges.some((e) => e.fromNode === nodeId || e.toNode === nodeId);
  const nodes = piece.nodes.filter((n) => n.id !== nodeId);
  if (isUsed || nodes.length === piece.nodes.length || nodes.length < MIN_NODES_AFTER_REMOVAL) return piece;
  return { ...piece, nodes };
}

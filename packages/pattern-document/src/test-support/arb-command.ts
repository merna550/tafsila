/** Random editing commands for the property tests. */
import type { DocumentLine, PatternDocument, Point } from "@tafsila/schemas";
import fc from "fast-check";
import type { CommandPayloads, CommandType, EditorCommand, PathTarget } from "../commands";
import { pieceFromNodes, rectangleNodes } from "../shapes";

/** Largest edge allowance tried, mm; larger than any real one. */
const MAX_ALLOWANCE_MM = 60;
/** Highest index drawn; it wraps around the nodes and edges a piece has. */
const MAX_INDEX = 200;

/** Ids that random lines, guides and layers share, so later commands meet earlier ones, and unknown ids too. */
const arbId = fc.constantFrom("a", "b", "c");

/** Where things go, in mm. */
type Coordinate = fc.Arbitrary<number>;

/**
 * Commands of one type.
 *
 * @param type - The type.
 * @param payload - What they carry.
 * @returns The arbitrary.
 */
function of<K extends CommandType>(
  type: K,
  payload: fc.Arbitrary<CommandPayloads[K]>,
): fc.Arbitrary<EditorCommand> {
  return payload.map((value) => ({ type, payload: value }) as EditorCommand);
}

/**
 * A canvas point.
 *
 * @param coordinate - Its coordinates.
 * @returns The arbitrary.
 */
function arbPoint(coordinate: Coordinate): fc.Arbitrary<Point> {
  return fc.record({ x: coordinate, y: coordinate });
}

/** Ids of the start document, ids commands may add, and unknown ones. */
interface Ids {
  /** Pieces. */
  readonly pieceId: fc.Arbitrary<string>;
  /** Layers. */
  readonly layerId: fc.Arbitrary<string>;
}

/**
 * Any command on open lines and guides.
 *
 * @param ids - Pieces and layers.
 * @param coordinate - Where things go.
 * @returns The arbitraries.
 */
function lineCommands({ pieceId, layerId }: Ids, coordinate: Coordinate): fc.Arbitrary<EditorCommand>[] {
  const point = arbPoint(coordinate);
  const nodes = fc
    .array(point, { minLength: 1, maxLength: 4 })
    .map((points) => points.map((at, i) => ({ id: `n${i}`, at, type: "corner" as const })));
  const line = fc
    .record({ id: arbId, layerId, nodes, pieceId: fc.option(pieceId) })
    .map(({ pieceId: owner, ...rest }): DocumentLine =>
      owner === null ? rest : { ...rest, pieceId: owner },
    );
  const node = fc.record({ lineId: arbId, nodeId: fc.constantFrom("n0", "n1", "n2") });
  const added = of(
    "add-line",
    line.map((made) => ({ line: made })),
  );
  const guide = fc.record({ id: arbId, axis: fc.constantFrom("x" as const, "y" as const), atMm: coordinate });
  return [
    // Three times, so that the others often find a line.
    added,
    added,
    added,
    of("remove-line", fc.record({ lineId: arbId })),
    of("move-line", fc.record({ lineId: arbId, by: point })),
    of(
      "move-node",
      fc.record({ node, to: point }).map((p) => ({ ...p.node, to: p.to })),
    ),
    of(
      "move-handle",
      fc.record({ node, to: point }).map((p) => ({ ...p.node, side: "out" as const, to: p.to })),
    ),
    of(
      "insert-node",
      node.map(({ lineId, nodeId }) => ({ lineId, afterNodeId: nodeId, t: 1 / 2, newId: "new" })),
    ),
    of("remove-node", node),
    of(
      "set-node-type",
      node.map((n) => ({ ...n, nodeType: "smooth" as const })),
    ),
    of(
      "add-guide",
      guide.map((made) => ({ guide: made })),
    ),
    of("move-guide", fc.record({ guideId: arbId, atMm: coordinate })),
    of("remove-guide", fc.record({ guideId: arbId })),
  ];
}

/**
 * Any command on layers.
 *
 * @param ids - Pieces and layers.
 * @returns The arbitraries.
 */
function layerCommands({ pieceId, layerId }: Ids): fc.Arbitrary<EditorCommand>[] {
  const target: fc.Arbitrary<PathTarget> = fc.oneof(fc.record({ pieceId }), fc.record({ lineId: arbId }));
  const layer = fc.record({
    id: arbId,
    name: fc.constantFrom("", "Layer"),
    visible: fc.boolean(),
    locked: fc.boolean(),
    kind: fc.constantFrom("pieces" as const, "construction" as const),
  });
  const changes = fc.record({ visible: fc.boolean(), locked: fc.boolean() }, { requiredKeys: [] });
  return [
    of(
      "add-layer",
      layer.map((made) => ({ layer: made })),
    ),
    of("update-layer", fc.record({ layerId, changes })),
    of("remove-layer", fc.record({ layerId })),
    of(
      "set-layer",
      fc.record({ on: target, layerId }).map((p) => ({ ...p.on, layerId: p.layerId })),
    ),
  ];
}

/**
 * Any command on lines, guides, layers and whole pieces.
 *
 * @param doc - The start document.
 * @param coordinate - Where things go, in mm.
 * @returns The arbitrary.
 */
export function arbDrawingCommand(doc: PatternDocument, coordinate: Coordinate): fc.Arbitrary<EditorCommand> {
  const ids: Ids = {
    pieceId: fc.constantFrom(...doc.pieces.map((p) => p.id), "piece-1", "gone"),
    layerId: fc.constantFrom(...doc.layers.map((l) => l.id), "a", "b"),
  };
  const { pieceId, layerId } = ids;
  const point = arbPoint(coordinate);
  const piece = fc
    .record({ from: point, to: point, layerId })
    .map(({ from, to, layerId: on }) => pieceFromNodes(doc, rectangleNodes(from, to), on) ?? doc.pieces[0]!);
  return fc.oneof(
    of(
      "add-piece",
      piece.map((made) => ({ piece: made })),
    ),
    of("remove-piece", fc.record({ pieceId })),
    of("rotate-piece", fc.record({ pieceId, toDeg: fc.integer({ min: -720, max: 720 }) })),
    of("set-piece-info", fc.record({ pieceId, quantity: fc.integer({ min: 0, max: 4 }) })),
    ...lineCommands(ids, coordinate),
    ...layerCommands(ids),
  );
}

/**
 * Any command on a node or edge that exists in the start document. Later commands may name one that an earlier command
 * removed, which must be harmless too.
 *
 * @param doc - The start document.
 * @param coordinate - Where nodes and handles go, in mm.
 * @returns The arbitrary.
 */
export function arbCommand(doc: PatternDocument, coordinate: Coordinate): fc.Arbitrary<EditorCommand> {
  const point = arbPoint(coordinate);
  const target = fc
    .record({ piece: fc.nat(doc.pieces.length - 1), index: fc.nat(MAX_INDEX) })
    .map(({ piece, index }) => {
      const { id: pieceId, nodes, edges } = doc.pieces[piece]!;
      return {
        node: { pieceId, nodeId: nodes[index % nodes.length]!.id },
        edge: { pieceId, edgeId: edges[index % edges.length]!.id },
      };
    });
  const place = fc.oneof(
    { arbitrary: point, weight: 4 },
    // On top of another node: the outline then has a side without length.
    { arbitrary: fc.constantFrom(...doc.pieces.flatMap((p) => p.nodes.map((n) => n.at))), weight: 1 },
  );
  return fc.oneof(
    fc.record({ target, to: place }).map(({ target: { node }, to }): EditorCommand => ({
      type: "move-piece",
      payload: { pieceId: node.pieceId, to },
    })),
    fc
      .record({ target, to: place })
      .map(({ target: { node }, to }): EditorCommand => ({ type: "move-node", payload: { ...node, to } })),
    fc
      .record({ target, to: place, side: fc.constantFrom("in" as const, "out" as const) })
      .map(({ target: { node }, to, side }): EditorCommand => ({
        type: "move-handle",
        payload: { ...node, side, to },
      })),
    fc
      .record({ target, t: fc.double({ min: 0, max: 1, noNaN: true }), newId: fc.uuid() })
      .map(({ target: { node }, t, newId }): EditorCommand => ({
        type: "insert-node",
        payload: { pieceId: node.pieceId, afterNodeId: node.nodeId, t, newId },
      })),
    target.map(({ node }): EditorCommand => ({ type: "remove-node", payload: node })),
    fc
      .record({
        target,
        nodeType: fc.constantFrom("corner" as const, "smooth" as const, "symmetric" as const),
      })
      .map(({ target: { node }, nodeType }): EditorCommand => ({
        type: "set-node-type",
        payload: { ...node, nodeType },
      })),
    fc
      .record({ target, mm: fc.option(fc.integer({ min: 0, max: MAX_ALLOWANCE_MM })) })
      .map(({ target: { edge }, mm }): EditorCommand => ({
        type: "set-edge-allowance",
        payload: { ...edge, mm },
      })),
  );
}

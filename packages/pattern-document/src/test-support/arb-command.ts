/** Random editing commands for the property tests. */
import type { PatternDocument, Point } from "@tafsila/schemas";
import fc from "fast-check";
import type { EditorCommand } from "../commands";

/** Largest edge allowance tried, mm; larger than any real one. */
const MAX_ALLOWANCE_MM = 60;
/** Highest index drawn; it wraps around the nodes and edges a piece has. */
const MAX_INDEX = 200;

/**
 * Any command on a node or edge that exists in the start document. Later commands may name one that an earlier command
 * removed, which must be harmless too.
 *
 * @param doc - The start document.
 * @param coordinate - Where nodes and handles go, in mm.
 * @returns The arbitrary.
 */
export function arbCommand(
  doc: PatternDocument,
  coordinate: fc.Arbitrary<number>,
): fc.Arbitrary<EditorCommand> {
  const point: fc.Arbitrary<Point> = fc.record({ x: coordinate, y: coordinate });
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

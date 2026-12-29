/** The fold edges of a piece, with the place and turn of their word. */
import { pathData } from "@tafsila/engine/viewer";
import { segmentBetween } from "@tafsila/pattern-document";
import { documentEdgeRun, documentNodePositions, type DocumentPiece, type Point } from "@tafsila/schemas";

/** One fold edge ready to draw. */
export interface FoldMark {
  /** The edge id. */
  readonly id: string;
  /** Path data in mm. */
  readonly d: string;
  /** Middle of the edge. */
  readonly at: Point;
  /** Turn of the word, in degrees; never upside down. */
  readonly angleDeg: number;
}

/** Degrees in half a turn. */
const HALF_TURN_DEG = 180;
/** Degrees in a quarter turn. */
const QUARTER_TURN_DEG = 90;

/**
 * Lists the fold edges.
 *
 * @param piece - The piece.
 * @returns One mark per fold edge.
 */
export function foldMarks(piece: DocumentPiece): FoldMark[] {
  const positions = documentNodePositions(piece.nodes);
  return piece.edges.flatMap((edge) => {
    const run = edge.kind === "fold" ? documentEdgeRun(positions, edge) : null;
    if (!run) return [];
    const nodes = Array.from(
      { length: run.count + 1 },
      (_, i) => piece.nodes[(run.start + i) % piece.nodes.length]!,
    );
    const [from, to] = [nodes[0]!.at, nodes.at(-1)!.at];
    const turn = (Math.atan2(to.y - from.y, to.x - from.x) * HALF_TURN_DEG) / Math.PI;
    const isUpsideDown = Math.abs(turn) > QUARTER_TURN_DEG;
    return [
      {
        id: edge.id,
        d: pathData(
          nodes.slice(1).map((node, i) => segmentBetween(nodes[i]!, node)),
          false,
        ),
        at: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 },
        angleDeg: isUpsideDown ? turn - Math.sign(turn) * HALF_TURN_DEG : turn,
      },
    ];
  });
}

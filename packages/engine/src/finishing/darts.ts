/**
 * Finishing sub-step: checks the darts a block recorded (FR-PAT-02, issue #131).
 * A dart carries its two legs, its apex and the edge it opens from. The fold direction is the rule
 * "towards the centre line" (docs/engine/README.md), so nothing more is stored; this only catches drafting bugs.
 */
import type { Dart, Point } from "@tafsila/schemas";
import { INTERIOR_DART_EDGE_ID } from "../constants/assembly";
import { DART_LEG_TOLERANCE_MM } from "../constants/labels";
import { DraftingError } from "../errors/drafting-error";
import { distancePointToPolyline, pointInPolygon, samplePath } from "../geometry";
import { type PieceDraft, type Step, withPieces } from "../pipeline/draft-context";

/** Why a dart does not fit its piece. */
export interface DartProblem {
  /** The finishing error code of the problem. */
  readonly code:
    "FINISHING_DART_EDGE_MISSING" | "FINISHING_DART_LEG_OFF_EDGE" | "FINISHING_DART_APEX_OUTSIDE";
  /** Technical message for logs. */
  readonly message: string;
}

/**
 * Checks that a dart on an edge has its two legs on that edge.
 *
 * @param piece - The piece.
 * @param dart - The dart.
 * @returns The problem, or undefined when the legs fit.
 */
function legProblem(piece: PieceDraft, dart: Dart): DartProblem | undefined {
  const edge = piece.edges.find((e) => e.id === dart.edgeId);
  if (!edge) {
    return {
      code: "FINISHING_DART_EDGE_MISSING",
      message: `Dart ${piece.id}/${dart.id} names unknown edge ${dart.edgeId}`,
    };
  }
  const edgePoints = samplePath(piece.stitchPath.slice(edge.fromSegment, edge.toSegment + 1));
  return dart.legs.some((leg) => distancePointToPolyline(leg, edgePoints) > DART_LEG_TOLERANCE_MM)
    ? {
        code: "FINISHING_DART_LEG_OFF_EDGE",
        message: `A leg of dart ${piece.id}/${dart.id} is not on edge ${edge.id}`,
      }
    : undefined;
}

/**
 * Checks where a dart sits: its legs on the edge it opens from and its apex inside the outline. A dart that lies
 * inside the piece (a fisheye half, #144) has its apex and its legs inside the outline instead.
 *
 * @param piece - The piece.
 * @param dart - The dart.
 * @param outline - The sampled outline.
 * @returns The first problem, or undefined when the dart fits.
 */
export function dartProblem(
  piece: PieceDraft,
  dart: Dart,
  outline: readonly Point[],
): DartProblem | undefined {
  if (dart.edgeId === INTERIOR_DART_EDGE_ID) {
    const isInside = [dart.apex, ...dart.legs].every((p) => pointInPolygon(p, outline));
    if (isInside) return undefined;
    return {
      code: "FINISHING_DART_APEX_OUTSIDE",
      message: `Interior dart ${piece.id}/${dart.id} is not inside the piece`,
    };
  }
  const legs = legProblem(piece, dart);
  if (legs) return legs;
  return pointInPolygon(dart.apex, outline)
    ? undefined
    : {
        code: "FINISHING_DART_APEX_OUTSIDE",
        message: `The apex of dart ${piece.id}/${dart.id} is outside the piece`,
      };
}

/**
 * Checks every dart of a piece.
 *
 * @param piece - The piece.
 * @throws {DraftingError} FINISHING_DART_EDGE_MISSING, FINISHING_DART_LEG_OFF_EDGE or FINISHING_DART_APEX_OUTSIDE.
 */
function assertDarts(piece: PieceDraft): void {
  const outline = samplePath(piece.stitchPath);
  for (const dart of piece.darts) {
    const problem = dartProblem(piece, dart, outline);
    if (problem) throw new DraftingError(problem.code, problem.message);
  }
}

/**
 * The dart step: validates the darts, changes nothing.
 *
 * @param ctx - Current context.
 * @returns The new context.
 */
export const dartStep: Step = (ctx) => {
  ctx.pieces.forEach(assertDarts);
  return withPieces(ctx, ctx.pieces);
};

/** Finishing sub-step: grain lines (FR-PAT-02, issue #131). A module may give its own line (a bias piece); this checks it. */
import type { Piece } from "@tafsila/schemas";
import { GRAIN_LINE_DEGENERATE_MM } from "../constants/labels";
import { DraftingError } from "../errors/drafting-error";
import { distance } from "../geometry";
import { type PieceDraft, type Step, withPieces } from "../pipeline/draft-context";

/**
 * Checks that a piece has a usable grain line.
 *
 * @param piece - The piece.
 * @throws {DraftingError} FINISHING_GRAIN_MISSING when the line is absent or shorter than the degenerate limit.
 */
function assertGrain(piece: PieceDraft): void {
  const line = piece.grainLine as Piece["grainLine"] | undefined;
  if (!line || distance(line[0], line[1]) < GRAIN_LINE_DEGENERATE_MM) {
    throw new DraftingError("FINISHING_GRAIN_MISSING", `Piece ${piece.id} has no usable grain line`);
  }
}

/**
 * The grain step: fails loudly when a piece has no usable grain line.
 *
 * @param ctx - Current context.
 * @returns The new context.
 */
export const grainStep: Step = (ctx) => {
  ctx.pieces.forEach(assertGrain);
  return withPieces(ctx, ctx.pieces);
};

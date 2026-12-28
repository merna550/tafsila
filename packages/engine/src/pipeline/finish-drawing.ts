/**
 * Finishes pieces that have no `DesignSpec`: a pattern edited, drawn or imported in the pattern editor (issue #548,
 * ADR-541). It only composes the steps of the pipeline; a problem becomes a failing check, never an exception.
 */
import type {
  EngineOptions,
  PatternCategory,
  PatternResult,
  Piece,
  Point,
  ValidationCheck,
} from "@tafsila/schemas";
import { GEOMETRY_EPSILON_MM, OFFSET_TOLERANCE_MM } from "../constants/geometry";
import { DraftingError } from "../errors/drafting-error";
import { allowanceFor, completeNotches, dartProblem } from "../finishing";
import { edgeLengthMm } from "../finishing/notches";
import { withSeamAllowance } from "../finishing/seam-allowance";
import { samplePath, samePoint } from "../geometry";
import { sizeLabelText } from "../i18n/pieces";
import { withPlacedLabels, withScaleSquare } from "../layout";
import { formatMessage, shownMm, type ValidationMessageCode } from "../validation/messages";
import { DART_RULES } from "../validation/rules/darts";
import { LABEL_RULES } from "../validation/rules/labels";
import { NOTCH_RULES } from "../validation/rules/notches";
import { SEAM_MATCH_RULES } from "../validation/rules/seam-match";
import { STRUCTURAL_RULES } from "../validation/rules/structural";
import { ENGINE_VERSION } from "../version";
import { buildReport } from "./build-report";
import { completePiece } from "./complete-piece";
import type { PieceDraft } from "./draft-context";
import type { PiecesContext, ValidationRule } from "./feature-module";

/** Seam allowance settings: a default per edge kind and overrides keyed "pieceId/edgeId". */
type SeamAllowanceOptions = EngineOptions["seamAllowance"];

/** The rules that read only the pieces, in the order of the generated report. */
const PIECE_RULES: readonly ValidationRule<PiecesContext>[] = [
  ...SEAM_MATCH_RULES,
  ...NOTCH_RULES,
  ...STRUCTURAL_RULES,
  ...LABEL_RULES,
  ...DART_RULES,
];

/** One finished piece and how its cut line was made. */
export interface FinishedOutline {
  /** The piece, complete enough to draw and print. */
  readonly piece: Piece;
  /** `engine`, or `failed` when the engine finds no cut line; the piece then carries its stitch line as cut line. */
  readonly cutLine: "engine" | "failed";
}

/** The pieces of a drawing and the settings they are finished with. */
export interface DrawingInput {
  /** The pieces: closed stitch lines with edges in path order that do not overlap. */
  readonly drafts: readonly PieceDraft[];
  /** Seam allowance settings, in mm. */
  readonly seamAllowance: SeamAllowanceOptions;
  /** What the drawing is. */
  readonly category: PatternCategory;
  /** Size printed on new labels. */
  readonly sizeLabel: string;
  /** Hash that identifies the drawing. */
  readonly createdFrom: string;
  /** True to place the labels and the scale square again; false keeps the ones the pieces carry. */
  readonly relabel: boolean;
}

/**
 * How far a notch lies outside its edge.
 *
 * @param atMm - Distance from the edge start.
 * @param lengthMm - Length of the edge.
 * @returns True when the notch is before the start or past the end.
 */
function isOffEdge(atMm: number, lengthMm: number): boolean {
  return atMm < -GEOMETRY_EPSILON_MM || atMm > lengthMm + GEOMETRY_EPSILON_MM;
}

/**
 * Length of each edge of a piece.
 *
 * @param piece - The piece.
 * @returns Lengths in mm by edge id.
 */
function edgeLengths(piece: PieceDraft): ReadonlyMap<string, number> {
  return new Map(piece.edges.map((edge) => [edge.id, edgeLengthMm(piece, edge)]));
}

/**
 * Moves a notch that fell off its edge to the nearest end, so the piece can still be drawn. `NOTCH_OFF_EDGE` reports it.
 *
 * @param piece - The piece.
 * @returns The piece; the same object when every notch fits.
 */
function withNotchesOnEdges(piece: PieceDraft): PieceDraft {
  const lengths = edgeLengths(piece);
  if (!piece.notches.some((n) => isOffEdge(n.atMm, lengths.get(n.edgeId) ?? 0))) return piece;
  return {
    ...piece,
    notches: piece.notches.map((n) => ({
      ...n,
      atMm: Math.min(lengths.get(n.edgeId) ?? 0, Math.max(0, n.atMm)),
    })),
  };
}

/**
 * True when a closed line has no visible gap. The offset of a wild outline can leave gaps of many millimetres; the
 * rounding gaps of generated patterns are below 0.02 mm.
 *
 * @param path - The line.
 * @returns Whether every segment starts where the one before it ends.
 */
function isJoined(path: Piece["cutPath"]): boolean {
  return path.every((segment, i) =>
    samePoint(path[(i + path.length - 1) % path.length]!.to, segment.from, OFFSET_TOLERANCE_MM),
  );
}

/**
 * The engine's allowance step, without its exception.
 *
 * @param piece - The piece.
 * @param seamAllowance - Seam allowance settings.
 * @returns The piece with its cut line, or undefined when the engine finds none or a broken one.
 */
function offsetOrUndefined(piece: PieceDraft, seamAllowance: SeamAllowanceOptions): PieceDraft | undefined {
  try {
    const offset = withSeamAllowance(piece, seamAllowance);
    return offset.cutPath && isJoined(offset.cutPath) ? offset : undefined;
  } catch (error) {
    if (error instanceof DraftingError) return undefined;
    throw error;
  }
}

/**
 * Adds the cut line, the allowances and the box to one piece. The editor worker calls it while a node moves.
 *
 * @param draft - The piece without its cut line.
 * @param seamAllowance - Seam allowance settings.
 * @returns The finished piece and how its cut line was made.
 */
export function finishOutline(draft: PieceDraft, seamAllowance: SeamAllowanceOptions): FinishedOutline {
  const piece = withNotchesOnEdges(draft);
  const offset = offsetOrUndefined(piece, seamAllowance);
  if (offset) return { piece: completePiece(offset), cutLine: "engine" };
  const edges = piece.edges.map((edge) => ({
    ...edge,
    seamAllowanceMm: allowanceFor(piece.id, edge, seamAllowance),
  }));
  return { piece: completePiece({ ...piece, edges, cutPath: piece.stitchPath }), cutLine: "failed" };
}

/**
 * A failing check about one reference.
 *
 * @param id - The rule.
 * @param code - The message code.
 * @param params - Values for the message.
 * @returns The check.
 */
function failedCheck(
  id: ValidationCheck["id"],
  code: ValidationMessageCode,
  params: { readonly ref: string; readonly mm?: number },
): ValidationCheck {
  return {
    id,
    code,
    status: "fail",
    message: formatMessage(code, params),
    ...(params.mm === undefined ? {} : { measuredMm: params.mm }),
    refs: [params.ref],
  };
}

/**
 * Notches that no longer fit on their edge, because an edit made it shorter (FR-VAL-04).
 *
 * @param piece - The piece as drawn.
 * @returns One failing check per notch.
 */
function notchChecks(piece: PieceDraft): ValidationCheck[] {
  const lengths = edgeLengths(piece);
  return piece.notches
    .filter((n) => isOffEdge(n.atMm, lengths.get(n.edgeId) ?? 0))
    .map((n) =>
      failedCheck("FR-VAL-04", "NOTCH_OFF_EDGE", {
        ref: `${piece.id}/${n.edgeId}#${n.id}`,
        mm: shownMm(lengths.get(n.edgeId) ?? 0),
      }),
    );
}

/**
 * Darts that no longer fit the outline, because an edit moved the line under them (FR-VAL-07).
 *
 * @param piece - The piece as drawn.
 * @returns One failing check per dart.
 */
function dartChecks(piece: PieceDraft): ValidationCheck[] {
  const outline: readonly Point[] = samplePath(piece.stitchPath);
  return piece.darts.flatMap((dart) => {
    const problem = dartProblem(piece, dart, outline);
    if (!problem) return [];
    const code = problem.code === "FINISHING_DART_APEX_OUTSIDE" ? "DART_APEX_OUTSIDE" : "DART_OFF_EDGE";
    return [failedCheck("FR-VAL-07", code, { ref: `${piece.id}/${dart.id}` })];
  });
}

/**
 * Pieces without a cut line that `STRUCT_MISSING_SA` does not see: it accepts a missing one when every named edge is a
 * fold, but the rest of the outline may still need an allowance.
 *
 * @param outlines - The finished pieces.
 * @param checks - The checks of the rules.
 * @returns One failing check per unseen piece.
 */
function cutLineChecks(
  outlines: readonly FinishedOutline[],
  checks: readonly ValidationCheck[],
): ValidationCheck[] {
  const reported = new Set(checks.filter((c) => c.code === "STRUCT_MISSING_SA").flatMap((c) => c.refs ?? []));
  return outlines
    .filter(({ piece, cutLine }) => cutLine === "failed" && !reported.has(piece.id))
    .map(({ piece }) => ({
      id: "FR-VAL-05",
      code: "STRUCT_MISSING_SA",
      status: "fail",
      message: formatMessage("STRUCT_MISSING_SA", { piece: piece.id, edge: "cut-path" }),
      refs: [piece.id],
    }));
}

/**
 * The text a piece already prints on its name or size line.
 *
 * @param piece - The piece.
 * @param kind - Which line.
 * @returns The text, or undefined when the piece has no such label.
 */
function storedText(piece: Piece, kind: "name" | "size"): Piece["name"] | undefined {
  return piece.labels.find((label) => label.kind === kind)?.text;
}

/**
 * Places the labels of every piece and the scale square again. Name and size keep the stored text when there is one,
 * so a client label survives an edit; the cut text follows the piece.
 *
 * @param pieces - The finished pieces.
 * @param sizeLabel - Size for a piece without a size label.
 * @returns The pieces with new labels.
 */
function relabelled(pieces: readonly Piece[], sizeLabel: string): Piece[] {
  const labelled = pieces.map((piece) =>
    withPlacedLabels(piece, {
      name: storedText(piece, "name") ?? piece.name,
      size: storedText(piece, "size") ?? sizeLabelText(sizeLabel),
    }),
  );
  return withScaleSquare(labelled).map(completePiece);
}

/**
 * Turns drawn pieces into the result every export accepts. It never throws for closed outlines with edges that exist:
 * a missing cut line, a dart off its edge or a notch off its edge is a failing check.
 *
 * @param input - The drawing.
 * @returns The pattern, with an empty sewing order.
 */
export function finishDrawing(input: DrawingInput): PatternResult {
  const outlines = completeNotches(input.drafts).map((draft) => finishOutline(draft, input.seamAllowance));
  const finished = outlines.map(({ piece }) => piece);
  const pieces = input.relabel ? relabelled(finished, input.sizeLabel) : finished;
  const ctx: PiecesContext = { pieces };
  const checks = PIECE_RULES.filter((rule) => rule.appliesTo(ctx)).flatMap((rule) =>
    rule.runMany ? [...rule.runMany(ctx)] : [rule.run(ctx)],
  );
  return Object.freeze({
    engineVersion: ENGINE_VERSION,
    pieces,
    sewingOrder: [],
    validation: buildReport([
      ...checks,
      ...cutLineChecks(outlines, checks),
      ...input.drafts.flatMap(notchChecks),
      ...input.drafts.flatMap(dartChecks),
    ]),
    meta: { category: input.category, sizeLabel: input.sizeLabel, createdFrom: input.createdFrom },
  });
}

/**
 * Between the editable document and the engine's `PatternResult` (spike #541). Runs in a worker only: it loads the
 * engine's finishing steps. The result goes to the unchanged PDF, SVG, projector and nesting code.
 */
import type { PatternResult, Path, Piece, ValidationCheck } from "@tafsila/schemas";
import {
  DEFAULT_SEAM_ALLOWANCE_MM,
  PATTERN_DOCUMENT_VERSION,
  type DocumentPiece,
  type PatternDocument,
} from "@tafsila/schemas";
import {
  buildReport,
  completeNotches,
  completePiece,
  createContext,
  DART_RULES,
  LABEL_RULES,
  NOTCH_RULES,
  rawInputHash,
  SEAM_MATCH_RULES,
  STRUCTURAL_RULES,
  withPieces,
  withSeamAllowance,
  type PieceDraft,
} from "@tafsila/engine/finishing";
import { pathLength } from "@tafsila/engine/geometry";
import { ENGINE_VERSION } from "@tafsila/engine/version";
import { cleanOffset } from "./clean-offset";
import { nodeIndex, nodesToPath, pathToNodes } from "./outline";

/** Gap between pieces when a pattern is first laid out on the canvas, mm. */
const PLACEMENT_GAP_MM = 60;
/** The rules that need no `DesignSpec`. */
const DOCUMENT_RULES = [
  ...STRUCTURAL_RULES,
  ...LABEL_RULES,
  ...SEAM_MATCH_RULES,
  ...NOTCH_RULES,
  ...DART_RULES,
];

/**
 * An editable document from an engine pattern.
 *
 * @param result - The pattern.
 * @param title - Document title.
 * @returns The document; turning it back gives the same stitch lines exactly.
 */
export function fromPatternResult(result: PatternResult, title: string): PatternDocument {
  let x = 0;
  const pieces = result.pieces.map((piece): DocumentPiece => {
    const placement = { x, y: 0, rotationDeg: 0 };
    x += piece.bbox.widthMm + PLACEMENT_GAP_MM;
    const nodes = pathToNodes(piece.stitchPath);
    return {
      id: piece.id,
      layerId: "pieces",
      name: piece.name,
      cut: piece.cut,
      placement,
      nodes,
      edges: piece.edges.map((e) => ({
        id: e.id,
        fromNode: nodes[e.fromSegment]!.id,
        toNode: nodes[(e.toSegment + 1) % nodes.length]!.id,
        ...(e.kind ? { kind: e.kind } : {}),
        seamAllowanceMm: e.seamAllowanceMm,
        ...(e.pairsWith ? { pairsWith: e.pairsWith } : {}),
      })),
      notches: piece.notches.map((n) => ({ ...n, from: "start" as const })),
      grainLine: piece.grainLine,
      darts: piece.darts,
      marks: piece.marks ?? [],
      labels: piece.labels,
      bodyLines: piece.bodyLines,
      ...(piece.sleeveCap ? { sleeveCap: piece.sleeveCap } : {}),
    };
  });
  return {
    format: "tafsila.pattern-document",
    schemaVersion: PATTERN_DOCUMENT_VERSION,
    unit: "mm",
    title,
    category: result.meta.category,
    sizeLabel: result.meta.sizeLabel,
    origin: {
      kind: "engine",
      engineVersion: result.engineVersion,
      createdFrom: result.meta.createdFrom,
      detached: false,
    },
    settings: { seamAllowanceMm: { ...DEFAULT_SEAM_ALLOWANCE_MM } },
    variables: [],
    layers: [{ id: "pieces", name: "pieces", visible: true, locked: false, kind: "pieces" }],
    references: [],
    pieces,
  };
}

/**
 * The engine draft of a document piece: nodes become segments and node ids become segment indexes.
 *
 * @param piece - The document piece.
 * @returns The draft without its cut line.
 */
function toDraft(piece: DocumentPiece): PieceDraft {
  const stitchPath = nodesToPath(piece.nodes);
  const count = piece.nodes.length;
  const edges = piece.edges.map((e) => ({
    id: e.id,
    fromSegment: nodeIndex(piece, e.fromNode),
    toSegment: (nodeIndex(piece, e.toNode) - 1 + count) % count,
    ...(e.kind ? { kind: e.kind } : {}),
    seamAllowanceMm: e.seamAllowanceMm ?? 0,
    ...(e.pairsWith ? { pairsWith: e.pairsWith } : {}),
  }));
  const notches = piece.notches.map(({ from, ...notch }) => {
    if (from === "start") return notch;
    const edge = edges.find((e) => e.id === notch.edgeId)!;
    const covered = ((edge.toSegment - edge.fromSegment + count) % count) + 1;
    const run = Array.from({ length: covered }, (_, k) => stitchPath[(edge.fromSegment + k) % count]!);
    return { ...notch, atMm: Math.max(0, pathLength(run) - notch.atMm) };
  });
  return {
    id: piece.id,
    name: piece.name,
    cut: piece.cut,
    stitchPath,
    edges,
    notches,
    bodyLines: piece.bodyLines,
    ...(piece.sleeveCap ? { sleeveCap: piece.sleeveCap } : {}),
    grainLine: piece.grainLine,
    darts: piece.darts,
    ...(piece.marks.length > 0 ? { marks: piece.marks } : {}),
    labels: piece.labels,
  };
}

/** One finished piece and how its cut line was made. */
export interface FinishedPiece {
  /** The piece, ready to print. */
  readonly piece: Piece;
  /** `engine`, `cleaned`, or `failed` when no cut line exists (the piece then shows its stitch line). */
  readonly cutLine: "engine" | "cleaned" | "failed";
}

/**
 * Seam allowance for one draft: the engine's step first, the loop clean-up only when that is wrong.
 *
 * @param draft - The piece without its cut line.
 * @param doc - The document, for its allowance settings.
 * @returns The finished piece.
 */
function finish(draft: PieceDraft, doc: PatternDocument): FinishedPiece {
  const defaults = { ...DEFAULT_SEAM_ALLOWANCE_MM, ...doc.settings.seamAllowanceMm };
  const own = doc.pieces.find((p) => p.id === draft.id)!;
  const allowance = own.edges.map((e) => {
    if (e.kind === "fold") return 0;
    return e.seamAllowanceMm ?? defaults[e.kind ?? "other"];
  });
  const count = draft.stitchPath.length;
  const mm = draft.stitchPath.map(() => defaults.other);
  draft.edges.forEach((e, k) => {
    const covered = ((e.toSegment - e.fromSegment + count) % count) + 1;
    for (let i = 0; i < covered; i += 1) mm[(e.fromSegment + i) % count] = allowance[k]!;
  });
  const perEdgeMm = Object.fromEntries(own.edges.map((e, k) => [`${own.id}/${e.id}`, allowance[k]!]));
  const edges = draft.edges.map((e, k) => ({ ...e, seamAllowanceMm: allowance[k]! }));
  const engine = (): Path | null => {
    try {
      return withSeamAllowance(draft, { defaultsMm: defaults, perEdgeMm }).cutPath ?? null;
    } catch {
      return null;
    }
  };
  const clean = cleanOffset(draft.stitchPath, mm, engine);
  const piece = completePiece({ ...draft, edges, cutPath: clean?.path ?? draft.stitchPath });
  return { piece, cutLine: clean?.method ?? "failed" };
}

/**
 * Finishes one piece; the editor worker uses it while a node moves.
 *
 * @param doc - The document.
 * @param pieceId - The piece.
 * @returns The finished piece, or null when it does not exist.
 */
export function finishPiece(doc: PatternDocument, pieceId: string): FinishedPiece | null {
  const piece = doc.pieces.find((p) => p.id === pieceId);
  return piece ? finish(toDraft(piece), doc) : null;
}

/**
 * Turns a document into the result every export already accepts.
 *
 * @param doc - The document.
 * @returns The pattern with a report of the rules that need no design.
 */
export function toPatternResult(doc: PatternDocument): PatternResult {
  const drafts = completeNotches(doc.pieces.map(toDraft));
  const pieces = drafts.map((d) => finish(d, doc).piece);
  // The rules read only `pieces`; the design, measurements and options they never touch are left empty.
  const ctx = withPieces(createContext({} as never, {} as never, {} as never), pieces);
  const checks: ValidationCheck[] = DOCUMENT_RULES.filter((r) => r.appliesTo(ctx)).flatMap((r) =>
    r.runMany ? [...r.runMany(ctx)] : [r.run(ctx)],
  );
  return {
    engineVersion: ENGINE_VERSION,
    pieces,
    sewingOrder: [],
    validation: buildReport(checks),
    // Hand-drawn trousers have no category yet; ADR-541 proposes `other` in P1a.
    meta: {
      category: doc.category ?? "dress",
      sizeLabel: doc.sizeLabel,
      createdFrom: rawInputHash(doc, null, null),
    },
  };
}

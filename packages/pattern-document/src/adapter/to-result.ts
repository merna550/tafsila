/**
 * Turns a document into the engine's `PatternResult`, so the PDF, SVG, projector, nesting and direct-cut code takes it
 * unchanged (FR-EDIT-05). The engine's own steps make the cut line; a problem is a failing check, never an exception.
 */
import {
  finishDrawing,
  type FinishedOutline,
  finishOutline,
  type PieceDraft,
  rawInputHash,
} from "@tafsila/engine/finishing";
import { pathLength } from "@tafsila/engine/geometry";
import {
  documentEdgeRun,
  documentNodePositions,
  type DocumentNode,
  type DocumentNotch,
  type DocumentPiece,
  type Edge,
  type EngineOptions,
  type Notch,
  type Path,
  type PatternDocument,
  type PatternResult,
} from "@tafsila/schemas";
import { nodesToPath } from "../outline";

/**
 * The nodes in an order where no edge crosses the start: the engine reads an edge from its first to its last segment.
 * At most one edge can cross it, because edges do not overlap. Engine patterns never need it.
 *
 * @param piece - The piece.
 * @returns The same closed line, started at the edge that crosses, if any.
 */
function nodesFromEdgeStart(piece: DocumentPiece): readonly DocumentNode[] {
  const positions = documentNodePositions(piece.nodes);
  for (const edge of piece.edges) {
    const run = documentEdgeRun(positions, edge)!;
    if (run.start + run.count > piece.nodes.length)
      return [...piece.nodes.slice(run.start), ...piece.nodes.slice(0, run.start)];
  }
  return piece.nodes;
}

/**
 * An engine notch: its distance is always from the start of the edge.
 *
 * @param notch - The document notch.
 * @param stitchPath - The outline.
 * @param edges - The edges of the piece.
 * @returns The notch. Its distance is below 0 when the edge became too short for a notch measured from the end; the
 * engine step reports that as `NOTCH_OFF_EDGE`.
 */
function fromEdgeStart({ from, ...notch }: DocumentNotch, stitchPath: Path, edges: readonly Edge[]): Notch {
  if (from === "start") return notch;
  const edge = edges.find((e) => e.id === notch.edgeId)!;
  const lengthMm = pathLength(stitchPath.slice(edge.fromSegment, edge.toSegment + 1));
  return { ...notch, atMm: lengthMm - notch.atMm };
}

/**
 * The engine draft of a document piece: nodes become segments and node ids become segment indexes.
 *
 * @param piece - A piece of a valid document.
 * @returns The draft without its cut line.
 */
function toDraft(piece: DocumentPiece): PieceDraft {
  const nodes = nodesFromEdgeStart(piece);
  const positions = documentNodePositions(nodes);
  const stitchPath = nodesToPath(nodes);
  const edges = piece.edges.map((edge): Edge => {
    const { start, count } = documentEdgeRun(positions, edge)!;
    return {
      id: edge.id,
      fromSegment: start,
      toSegment: start + count - 1,
      ...(edge.kind ? { kind: edge.kind } : {}),
      seamAllowanceMm: edge.seamAllowanceMm ?? 0,
      ...(edge.pairsWith ? { pairsWith: edge.pairsWith } : {}),
    };
  });
  return {
    id: piece.id,
    name: piece.name,
    cut: piece.cut,
    stitchPath,
    edges,
    notches: piece.notches.map((notch) => fromEdgeStart(notch, stitchPath, edges)),
    bodyLines: piece.bodyLines,
    ...(piece.sleeveCap ? { sleeveCap: piece.sleeveCap } : {}),
    grainLine: piece.grainLine,
    darts: piece.darts,
    ...(piece.marks.length > 0 ? { marks: piece.marks } : {}),
    labels: piece.labels,
  };
}

/**
 * The engine's allowance options for some pieces: the document settings, and the edges with a number of their own.
 *
 * @param doc - The document.
 * @param pieces - The pieces to include.
 * @returns The options.
 */
function allowanceOptions(
  doc: PatternDocument,
  pieces: readonly DocumentPiece[],
): EngineOptions["seamAllowance"] {
  const own = pieces.flatMap((piece) =>
    piece.edges.flatMap((edge) =>
      edge.seamAllowanceMm === undefined ? [] : [[`${piece.id}/${edge.id}`, edge.seamAllowanceMm] as const],
    ),
  );
  return { defaultsMm: doc.settings.seamAllowanceMm, perEdgeMm: Object.fromEntries(own) };
}

/**
 * Finishes one piece; the editor worker uses it while a node moves, so it does only the work of that piece. Labels
 * stay where they are stored: `toPatternResult` places them again.
 *
 * @param doc - A valid document.
 * @param pieceId - The piece.
 * @returns The piece with its cut line and how that was made, or null when the piece does not exist.
 */
export function finishPiece(doc: PatternDocument, pieceId: string): FinishedOutline | null {
  const piece = doc.pieces.find((p) => p.id === pieceId);
  return piece ? finishOutline(toDraft(piece), allowanceOptions(doc, [piece])) : null;
}

/**
 * Turns a document into the result every export accepts. It never throws for a valid document: an export must look at
 * `validation.status`, as the PDF and nesting workers do.
 *
 * @param doc - A valid document.
 * @returns The pattern, with an empty sewing order and the checks that need no design.
 */
export function toPatternResult(doc: PatternDocument): PatternResult {
  return finishDrawing({
    drafts: doc.pieces.map(toDraft),
    seamAllowance: allowanceOptions(doc, doc.pieces),
    category: doc.category ?? "other",
    sizeLabel: doc.sizeLabel,
    createdFrom: rawInputHash(doc, null, null),
    relabel: doc.origin.kind !== "engine" || doc.origin.detached,
  });
}

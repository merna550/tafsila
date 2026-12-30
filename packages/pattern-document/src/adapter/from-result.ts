/** Opens an engine pattern as an editable document (FR-EDIT-02). */
import { layoutSheet } from "@tafsila/engine/finishing";
import {
  DEFAULT_SEAM_ALLOWANCE_MM,
  PATTERN_DOCUMENT_VERSION,
  type DocumentEdge,
  type DocumentPiece,
  type Edge,
  type EdgeKind,
  type PatternDocument,
  type PatternResult,
  type Piece,
  type Point,
} from "@tafsila/schemas";
import { CONSTRUCTION_LAYER } from "../layers";
import { pathToNodes } from "../outline";

/** Id of the layer the pieces open on. */
const PIECES_LAYER_ID = "pieces";

/** What the document adds to the pattern. */
export interface OpenOptions {
  /** Document title. */
  readonly title: string;
  /** The saved pattern version it comes from. */
  readonly versionId?: string;
}

/**
 * The value most edges of one kind use; a tie takes the larger, which is the safer one to cut.
 *
 * @param edges - All edges of the pattern.
 * @param kind - The kind.
 * @returns The allowance in mm, or the default when the pattern has no such edge.
 */
function commonAllowanceMm(edges: readonly Edge[], kind: EdgeKind): number {
  const uses = new Map<number, number>();
  for (const edge of edges) {
    if ((edge.kind ?? "other") === kind)
      uses.set(edge.seamAllowanceMm, (uses.get(edge.seamAllowanceMm) ?? 0) + 1);
  }
  const [most] = [...uses].sort(([mmA, usesA], [mmB, usesB]) => usesB - usesA || mmB - mmA);
  return most?.[0] ?? DEFAULT_SEAM_ALLOWANCE_MM[kind];
}

/**
 * The allowance settings of a pattern: one value per edge kind.
 *
 * @param result - The pattern.
 * @returns The settings.
 */
function allowanceSettings(result: PatternResult): Record<EdgeKind, number> {
  const edges = result.pieces.flatMap((piece) => piece.edges);
  return {
    side: commonAllowanceMm(edges, "side"),
    neckline: commonAllowanceMm(edges, "neckline"),
    armhole: commonAllowanceMm(edges, "armhole"),
    hem: commonAllowanceMm(edges, "hem"),
    other: commonAllowanceMm(edges, "other"),
  };
}

/**
 * One edge with node ids; it keeps its own allowance only when that differs from the setting of its kind.
 *
 * @param edge - The engine edge.
 * @param nodes - Nodes of the piece.
 * @param settings - Allowance per kind.
 * @returns The document edge.
 */
function toDocumentEdge(
  edge: Edge,
  nodes: DocumentPiece["nodes"],
  settings: Readonly<Record<EdgeKind, number>>,
): DocumentEdge {
  const followsSetting = edge.kind === "fold" || edge.seamAllowanceMm === settings[edge.kind ?? "other"];
  return {
    id: edge.id,
    fromNode: nodes[edge.fromSegment]!.id,
    toNode: nodes[(edge.toSegment + 1) % nodes.length]!.id,
    ...(edge.kind ? { kind: edge.kind } : {}),
    ...(followsSetting ? {} : { seamAllowanceMm: edge.seamAllowanceMm }),
    ...(edge.pairsWith ? { pairsWith: edge.pairsWith } : {}),
  };
}

/**
 * One piece with nodes instead of segments.
 *
 * @param piece - The engine piece.
 * @param offset - Where it lies on the canvas, mm.
 * @param settings - Allowance per kind.
 * @returns The document piece.
 */
function toDocumentPiece(
  piece: Piece,
  offset: Point,
  settings: Readonly<Record<EdgeKind, number>>,
): DocumentPiece {
  const nodes = pathToNodes(piece.stitchPath);
  return {
    id: piece.id,
    layerId: PIECES_LAYER_ID,
    name: piece.name,
    cut: piece.cut,
    placement: { x: offset.x, y: offset.y, rotationDeg: 0 },
    nodes,
    edges: piece.edges.map((edge) => toDocumentEdge(edge, nodes, settings)),
    notches: piece.notches.map((notch) => ({ ...notch, from: "start" as const })),
    grainLine: piece.grainLine,
    darts: piece.darts,
    marks: piece.marks ?? [],
    labels: piece.labels,
    bodyLines: piece.bodyLines,
    ...(piece.sleeveCap ? { sleeveCap: piece.sleeveCap } : {}),
  };
}

/**
 * An editable document from an engine pattern. Until it is edited, `toPatternResult` gives the same pattern back:
 * every coordinate within 1e-9 mm (a node keeps one position where two segments met with a rounding gap).
 *
 * @param result - The pattern.
 * @param options - Title and saved version.
 * @returns The document, not detached.
 */
export function fromPatternResult(result: PatternResult, options: OpenOptions): PatternDocument {
  const seamAllowanceMm = allowanceSettings(result);
  // The rows of the print sheet: a piece's own coordinates may start anywhere, so its width alone is not enough.
  const pieces = layoutSheet(result.pieces).placements.map(({ piece, offset }) =>
    toDocumentPiece(piece, offset, seamAllowanceMm),
  );
  return {
    format: "tafsila.pattern-document",
    schemaVersion: PATTERN_DOCUMENT_VERSION,
    unit: "mm",
    title: options.title,
    category: result.meta.category,
    sizeLabel: result.meta.sizeLabel,
    origin: {
      kind: "engine",
      ...(options.versionId ? { versionId: options.versionId } : {}),
      engineVersion: result.engineVersion,
      createdFrom: result.meta.createdFrom,
      detached: false,
    },
    settings: { seamAllowanceMm },
    variables: [],
    layers: [
      { id: PIECES_LAYER_ID, name: "pieces", visible: true, locked: false, kind: "pieces" },
      CONSTRUCTION_LAYER,
    ],
    references: [],
    pieces,
    lines: [],
    guides: [],
  };
}

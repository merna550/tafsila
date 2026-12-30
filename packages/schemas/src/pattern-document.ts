/**
 * The editable pattern document of the pattern editor (FR-EDIT-01, ADR-541). Lengths are stored in millimetres; the
 * page shows centimetres. Nodes have stable ids and edges point at node ids, so inserting a node moves nothing else.
 * The cut line is never stored: it always follows from the stitch line and the allowances.
 */
import { z } from "zod";
import { patternCategorySchema } from "./design-spec";
import { edgeKindSchema } from "./engine-options";
import {
  dartSchema,
  edgeSchema,
  labelSchema,
  markSchema,
  notchSchema,
  pieceEdgeKindSchema,
  pieceSchema,
  pointSchema,
} from "./pattern";

/** Version of the format written today; `openPatternDocument` upgrades older documents to it. */
export const PATTERN_DOCUMENT_VERSION = 2;
/** Most nodes one document may hold: a stress case is 2000, so this only stops hostile files. */
export const PATTERN_DOCUMENT_MAX_NODES = 20_000;
/**
 * Largest size of any number inside a piece or a setting (20 m in mm). Larger ones overflow the geometry, and a grid
 * step added to them can be rounded away, so a scan over the piece would never end.
 */
export const PATTERN_DOCUMENT_MAX_VALUE = 20_000;
/** Fewest nodes of a closed outline (two curves can close a shape). */
const MIN_NODES = 2;
/** Fewest nodes of an open line. */
export const MIN_LINE_NODES = 2;
/** Fewest known points of a photo scale. */
const MIN_CALIBRATION_POINTS = 2;
/** Values in a 3x3 matrix. */
const MATRIX_LENGTH = 9;

/** Why a document is refused; the message of the matching Zod issue. */
export type PatternDocumentIssueCode =
  | "DUPLICATE_NODE_ID"
  | "DUPLICATE_EDGE_ID"
  | "DUPLICATE_NOTCH_ID"
  | "DUPLICATE_PIECE_ID"
  | "DUPLICATE_LAYER_ID"
  | "DUPLICATE_LINE_ID"
  | "DUPLICATE_GUIDE_ID"
  | "EDGE_NODE_MISSING"
  | "EDGES_OVERLAP"
  | "NOTCH_EDGE_MISSING"
  | "NOTCH_PARTNER_MISSING"
  | "LAYER_MISSING"
  | "LINE_PIECE_MISSING"
  | "PIECE_ID_INVALID"
  | "TOO_MANY_NODES"
  | "VALUE_OUT_OF_RANGE";

const idSchema = z.string().min(1);
/** A piece id; `/` would make the reference `piece/edge` of the engine ambiguous. */
const pieceIdSchema = idSchema.refine((id) => !id.includes("/"), {
  message: "PIECE_ID_INVALID" satisfies PatternDocumentIssueCode,
});

/** How the two handles of a node move together: not at all, on one line, or on one line with equal lengths. */
export const documentNodeTypeSchema = z.enum(["corner", "smooth", "symmetric"]);

/** How the two handles of a node move together. */
export type DocumentNodeType = z.infer<typeof documentNodeTypeSchema>;

/** One point of a stitch line or an open line; `in` and `out` are absolute handle positions, absent on a straight side. */
export const documentNodeSchema = z.object({
  id: idSchema,
  at: pointSchema,
  in: pointSchema.optional(),
  out: pointSchema.optional(),
  type: documentNodeTypeSchema,
});

/** One point of a stitch line or an open line. */
export type DocumentNode = z.infer<typeof documentNodeSchema>;

/** A named run of the stitch line, from one node to another in drawing order. It may cross the first node. */
export const documentEdgeSchema = z.object({
  id: idSchema,
  fromNode: idSchema,
  toNode: idSchema,
  kind: pieceEdgeKindSchema.optional(),
  /** Allowance of this edge only, in mm; absent means the document setting for its kind. A fold is always 0. */
  seamAllowanceMm: z.number().min(0).optional(),
  pairsWith: edgeSchema.shape.pairsWith,
});

/** A named run of the stitch line. */
export type DocumentEdge = z.infer<typeof documentEdgeSchema>;

/** A balance mark measured from the start or the end of its edge. */
export const documentNotchSchema = z.object({
  id: idSchema,
  edgeId: idSchema,
  from: z.enum(["start", "end"]),
  atMm: z.number().min(0),
  marks: notchSchema.shape.marks,
  pairsWith: notchSchema.shape.pairsWith,
});

/** A balance mark on a document edge. */
export type DocumentNotch = z.infer<typeof documentNotchSchema>;

/**
 * True when every number inside a value is small enough for the geometry; the editor refuses an edit that is not.
 *
 * @param value - Plain JSON data.
 * @returns Whether all numbers are within {@link PATTERN_DOCUMENT_MAX_VALUE}; false for `NaN`.
 */
export function isWithinDocumentRange(value: unknown): boolean {
  if (typeof value === "number") return Math.abs(value) <= PATTERN_DOCUMENT_MAX_VALUE;
  if (typeof value !== "object" || value === null) return true;
  return Object.values(value).every(isWithinDocumentRange);
}

/** The sides an edge covers; side i runs from node i to the next one. */
export interface DocumentEdgeRun {
  /** Index of its first side. */
  readonly start: number;
  /** Number of sides, at least 1; an edge from a node to itself is the whole outline. */
  readonly count: number;
}

/**
 * The sides of the outline an edge covers.
 *
 * @param nodePositions - Index of each node by id.
 * @param edge - The edge.
 * @returns The run, or undefined when a node does not exist.
 */
export function documentEdgeRun(
  nodePositions: ReadonlyMap<string, number>,
  edge: Pick<DocumentEdge, "fromNode" | "toNode">,
): DocumentEdgeRun | undefined {
  const start = nodePositions.get(edge.fromNode);
  const end = nodePositions.get(edge.toNode);
  if (start === undefined || end === undefined) return undefined;
  return { start, count: ((end - start - 1 + nodePositions.size) % nodePositions.size) + 1 };
}

/**
 * Index of each node of an outline.
 *
 * @param nodes - Nodes in drawing order.
 * @returns Index by node id.
 */
export function documentNodePositions(nodes: readonly DocumentNode[]): ReadonlyMap<string, number> {
  return new Map(nodes.map((node, index) => [node.id, index]));
}

/** Writes one refusal at a place of the document. */
type Refuse = (message: PatternDocumentIssueCode, path?: (string | number)[]) => void;

/**
 * Makes the function that writes refusals.
 *
 * @param ctx - Zod refinement context.
 * @returns The function.
 */
function refuser(ctx: z.RefinementCtx): Refuse {
  return (message, path = []) => ctx.addIssue({ code: "custom", message, path });
}

/**
 * True when a list holds a value twice.
 *
 * @param values - Ids.
 * @returns Whether they are not unique.
 */
function hasDuplicates(values: readonly string[]): boolean {
  return new Set(values).size !== values.length;
}

/** The parts of a piece its own checks read. */
interface OutlineParts {
  /** The closed stitch line. */
  readonly nodes: readonly DocumentNode[];
  /** Its named runs. */
  readonly edges: readonly DocumentEdge[];
  /** The marks on them. */
  readonly notches: readonly DocumentNotch[];
}

/**
 * Checks that an edge names existing nodes and covers no side another edge covers.
 *
 * @param edge - The edge.
 * @param positions - Index of each node by id.
 * @param covered - Sides covered so far; the sides of this edge are added.
 * @returns The problem, or undefined.
 */
function edgeProblem(
  edge: DocumentEdge,
  positions: ReadonlyMap<string, number>,
  covered: Set<number>,
): PatternDocumentIssueCode | undefined {
  const run = documentEdgeRun(positions, edge);
  if (!run) return "EDGE_NODE_MISSING";
  for (let k = 0; k < run.count; k += 1) {
    const side = (run.start + k) % positions.size;
    if (covered.has(side)) return "EDGES_OVERLAP";
    covered.add(side);
  }
  return undefined;
}

/**
 * Checks the references inside one piece.
 *
 * @param piece - The piece.
 * @param refuse - Receives each problem.
 */
function checkPiece(piece: OutlineParts, refuse: Refuse): void {
  if (hasDuplicates(piece.nodes.map((n) => n.id))) refuse("DUPLICATE_NODE_ID", ["nodes"]);
  if (hasDuplicates(piece.edges.map((e) => e.id))) refuse("DUPLICATE_EDGE_ID", ["edges"]);
  // Engine patterns repeat a notch id inside a piece, always on different edges, so the pair is what must be unique.
  if (hasDuplicates(piece.notches.map((n) => JSON.stringify([n.edgeId, n.id]))))
    refuse("DUPLICATE_NOTCH_ID", ["notches"]);
  const positions = documentNodePositions(piece.nodes);
  const covered = new Set<number>();
  piece.edges.forEach((edge, index) => {
    const problem = edgeProblem(edge, positions, covered);
    if (problem) refuse(problem, ["edges", index]);
  });
  const edges = new Set(piece.edges.map((e) => e.id));
  piece.notches.forEach((notch, index) => {
    if (!edges.has(notch.edgeId)) refuse("NOTCH_EDGE_MISSING", ["notches", index]);
  });
}

/** One editable piece: its closed stitch line as nodes, and what is drawn on it. */
export const documentPieceSchema = z
  .object({
    id: pieceIdSchema,
    layerId: idSchema,
    name: pieceSchema.shape.name,
    cut: pieceSchema.shape.cut,
    /** Where the piece lies on the canvas; it never changes the piece itself. */
    placement: z.object({ x: z.number(), y: z.number(), rotationDeg: z.number() }),
    nodes: z.array(documentNodeSchema).min(MIN_NODES),
    edges: z.array(documentEdgeSchema),
    notches: z.array(documentNotchSchema),
    grainLine: pieceSchema.shape.grainLine,
    darts: z.array(dartSchema),
    marks: z.array(markSchema),
    labels: z.array(labelSchema),
    bodyLines: pieceSchema.shape.bodyLines,
    sleeveCap: pieceSchema.shape.sleeveCap,
  })
  .superRefine((piece, ctx) => checkPiece(piece, refuser(ctx)));

/** One editable piece. */
export type DocumentPiece = z.infer<typeof documentPieceSchema>;

/** Where a document came from. */
export const documentOriginSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("blank") }),
  z.object({
    kind: z.literal("engine"),
    /** The saved pattern version it was opened from. */
    versionId: idSchema.optional(),
    engineVersion: idSchema,
    createdFrom: idSchema,
    /** True after the first geometry edit: the design no longer describes the drawing. */
    detached: z.boolean(),
  }),
  z.object({
    kind: z.literal("import"),
    fileType: z.enum(["svg", "dxf", "pdf"]),
    scale: z.number().positive(),
  }),
  z.object({ kind: z.literal("photo"), referenceId: idSchema }),
]);

/** A photo or scan placed under the drawing, with the calibration that turns its pixels into mm. */
export const documentReferenceSchema = z.object({
  id: idSchema,
  layerId: idSchema,
  assetId: idSchema,
  widthPx: z.number().int().positive(),
  heightPx: z.number().int().positive(),
  opacity: z.number().min(0).max(1),
  calibration: z
    .object({
      points: z.array(z.object({ px: pointSchema, mm: pointSchema })).min(MIN_CALIBRATION_POINTS),
      imageToMm: z.array(z.number()).length(MATRIX_LENGTH),
    })
    .optional(),
});

/** A named length; `expression` is reserved for P4 and ignored today. */
export const documentVariableSchema = z.object({
  id: idSchema,
  name: z.string().min(1),
  valueMm: z.number(),
  source: z.string().optional(),
  expression: z.string().optional(),
});

/** A layer of the drawing. */
export const documentLayerSchema = z.object({
  id: idSchema,
  name: z.string().min(1),
  visible: z.boolean(),
  locked: z.boolean(),
  kind: z.enum(["pieces", "construction", "reference"]),
});

/** A layer of the drawing. */
export type DocumentLayer = z.infer<typeof documentLayerSchema>;

/**
 * An open line that is not part of an outline. With `pieceId` it is internal: its points are in piece coordinates, so it
 * moves and turns with the piece. Without it, it is a construction line on the canvas.
 */
export const documentLineSchema = z.object({
  id: idSchema,
  layerId: idSchema,
  pieceId: idSchema.optional(),
  nodes: z.array(documentNodeSchema).min(MIN_LINE_NODES),
});

/** An internal or construction line. */
export type DocumentLine = z.infer<typeof documentLineSchema>;

/** An endless straight line on the canvas to snap to: `x` is upright and `y` is level. */
export const documentGuideSchema = z.object({ id: idSchema, axis: z.enum(["x", "y"]), atMm: z.number() });

/** A guide of the canvas. */
export type DocumentGuide = z.infer<typeof documentGuideSchema>;

/** The parts of a document its own checks read. */
interface DocumentParts {
  /** Allowance per edge kind. */
  readonly settings: { readonly seamAllowanceMm: Readonly<Record<string, number>> };
  /** The layers. */
  readonly layers: readonly DocumentLayer[];
  /** Photos and scans. */
  readonly references: readonly z.infer<typeof documentReferenceSchema>[];
  /** The pieces. */
  readonly pieces: readonly DocumentPiece[];
  /** Internal and construction lines. */
  readonly lines: readonly DocumentLine[];
  /** Guides of the canvas. */
  readonly guides: readonly DocumentGuide[];
}

/**
 * Number of nodes of a document, of its pieces and its open lines.
 *
 * @param doc - The document.
 * @returns The number, limited by {@link PATTERN_DOCUMENT_MAX_NODES}.
 */
export function documentNodeCount(doc: Pick<DocumentParts, "pieces" | "lines">): number {
  return [...doc.pieces, ...doc.lines].reduce((sum, { nodes }) => sum + nodes.length, 0);
}

/**
 * Checks that every notch partner exists: the engine completes notches in pairs and cannot do it without one. A seam
 * whose partner is missing is allowed, because validation reports it.
 *
 * @param pieces - The pieces.
 * @param refuse - Receives each problem.
 */
function checkNotchPartners(pieces: readonly DocumentPiece[], refuse: Refuse): void {
  const edges = new Set(pieces.flatMap((p) => p.edges.map((e) => `${p.id}/${e.id}`)));
  pieces.forEach((piece, p) =>
    piece.notches.forEach(({ pairsWith }, n) => {
      if (pairsWith && !edges.has(`${pairsWith.pieceId}/${pairsWith.edgeId}`))
        refuse("NOTCH_PARTNER_MISSING", ["pieces", p, "notches", n]);
    }),
  );
}

/**
 * Checks the open lines and the guides. A construction line is not limited in size, like the place of a piece: both only
 * say where something lies on the canvas.
 *
 * @param doc - The document.
 * @param refuse - Receives each problem.
 */
function checkLinesAndGuides(doc: DocumentParts, refuse: Refuse): void {
  if (hasDuplicates(doc.lines.map((l) => l.id))) refuse("DUPLICATE_LINE_ID", ["lines"]);
  if (hasDuplicates(doc.guides.map((g) => g.id))) refuse("DUPLICATE_GUIDE_ID", ["guides"]);
  if (!isWithinDocumentRange(doc.guides)) refuse("VALUE_OUT_OF_RANGE", ["guides"]);
  const pieces = new Set(doc.pieces.map((p) => p.id));
  doc.lines.forEach((line, index) => {
    if (hasDuplicates(line.nodes.map((n) => n.id))) refuse("DUPLICATE_NODE_ID", ["lines", index, "nodes"]);
    if (line.pieceId === undefined) return;
    if (!pieces.has(line.pieceId)) refuse("LINE_PIECE_MISSING", ["lines", index]);
    if (!isWithinDocumentRange(line.nodes)) refuse("VALUE_OUT_OF_RANGE", ["lines", index]);
  });
}

/**
 * Checks sizes and the references between the parts of a document.
 *
 * @param doc - The document.
 * @param refuse - Receives each problem.
 */
function checkDocument(doc: DocumentParts, refuse: Refuse): void {
  if (documentNodeCount(doc) > PATTERN_DOCUMENT_MAX_NODES) refuse("TOO_MANY_NODES", ["pieces"]);
  if (hasDuplicates(doc.pieces.map((p) => p.id))) refuse("DUPLICATE_PIECE_ID", ["pieces"]);
  if (hasDuplicates(doc.layers.map((l) => l.id))) refuse("DUPLICATE_LAYER_ID", ["layers"]);
  if (!isWithinDocumentRange(doc.settings)) refuse("VALUE_OUT_OF_RANGE", ["settings"]);
  const layers = new Set(doc.layers.map((l) => l.id));
  doc.pieces.forEach((piece, index) => {
    if (!layers.has(piece.layerId)) refuse("LAYER_MISSING", ["pieces", index]);
    if (!isWithinDocumentRange({ ...piece, placement: undefined }))
      refuse("VALUE_OUT_OF_RANGE", ["pieces", index]);
  });
  for (const list of ["references", "lines"] as const)
    doc[list].forEach(({ layerId }, index) => {
      if (!layers.has(layerId)) refuse("LAYER_MISSING", [list, index]);
    });
  checkLinesAndGuides(doc, refuse);
  checkNotchPartners(doc.pieces, refuse);
}

/** The whole editable pattern. */
export const patternDocumentSchema = z
  .object({
    format: z.literal("tafsila.pattern-document"),
    schemaVersion: z.literal(PATTERN_DOCUMENT_VERSION),
    unit: z.literal("mm"),
    title: z.string(),
    category: patternCategorySchema.optional(),
    sizeLabel: z.string().min(1),
    origin: documentOriginSchema,
    settings: z.object({ seamAllowanceMm: z.record(edgeKindSchema, z.number().min(0)) }),
    variables: z.array(documentVariableSchema),
    layers: z.array(documentLayerSchema).min(1),
    references: z.array(documentReferenceSchema),
    pieces: z.array(documentPieceSchema),
    lines: z.array(documentLineSchema),
    guides: z.array(documentGuideSchema),
  })
  .superRefine((doc, ctx) => checkDocument(doc, refuser(ctx)));

/** The whole editable pattern. */
export type PatternDocument = z.infer<typeof patternDocumentSchema>;

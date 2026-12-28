/**
 * The editable pattern document of the pattern editor (spike #541, ADR-541). Lengths are stored in millimetres; the
 * page shows centimetres. Nodes have stable ids and edges point at node ids, so inserting a node moves nothing else.
 * The cut line is never stored: it always follows from the stitch line and the allowances.
 */
import { z } from "zod";
import { garmentCategorySchema } from "./design-spec";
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

/** Version of the format written today; older documents go through `migratePatternDocument`. */
export const PATTERN_DOCUMENT_VERSION = 1;
/** Most nodes one document may hold: a stress case is 2000, so this only stops hostile files. */
export const PATTERN_DOCUMENT_MAX_NODES = 20_000;
/** Fewest nodes of a closed outline (two curves can close a shape). */
const MIN_NODES = 2;
/** Values in a 3x3 matrix. */
const MATRIX_LENGTH = 9;

const idSchema = z.string().min(1);

/** One point of the closed stitch line; `in` and `out` are absolute handle positions, absent on a straight side. */
export const documentNodeSchema = z.object({
  id: idSchema,
  at: pointSchema,
  in: pointSchema.optional(),
  out: pointSchema.optional(),
  type: z.enum(["corner", "smooth", "symmetric"]),
});

/** One point of the closed stitch line. */
export type DocumentNode = z.infer<typeof documentNodeSchema>;

/** A named run of the stitch line, from one node to another in drawing order. */
export const documentEdgeSchema = z.object({
  id: idSchema,
  fromNode: idSchema,
  toNode: idSchema,
  kind: pieceEdgeKindSchema.optional(),
  /** Allowance of this edge only; absent means the document setting for its kind. */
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

/** One editable piece: its closed stitch line as nodes, and what is drawn on it. */
export const documentPieceSchema = z
  .object({
    id: idSchema,
    layerId: idSchema,
    name: pieceSchema.shape.name,
    cut: pieceSchema.shape.cut,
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
  .superRefine((piece, ctx) => {
    const nodes = new Set(piece.nodes.map((n) => n.id));
    if (nodes.size !== piece.nodes.length) ctx.addIssue({ code: "custom", message: "DUPLICATE_NODE_ID" });
    for (const edge of piece.edges) {
      if (!nodes.has(edge.fromNode) || !nodes.has(edge.toNode))
        ctx.addIssue({ code: "custom", path: ["edges", edge.id], message: "EDGE_NODE_MISSING" });
    }
    const edges = new Set(piece.edges.map((e) => e.id));
    for (const notch of piece.notches) {
      if (!edges.has(notch.edgeId))
        ctx.addIssue({ code: "custom", path: ["notches", notch.id], message: "NOTCH_EDGE_MISSING" });
    }
  });

/** One editable piece. */
export type DocumentPiece = z.infer<typeof documentPieceSchema>;

/** Where a document came from. */
export const documentOriginSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("blank") }),
  z.object({
    kind: z.literal("engine"),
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
      points: z.array(z.object({ px: pointSchema, mm: pointSchema })).min(2),
      imageToMm: z.array(z.number()).length(MATRIX_LENGTH),
    })
    .optional(),
});

/** The whole editable pattern. */
export const patternDocumentSchema = z
  .object({
    format: z.literal("tafsila.pattern-document"),
    schemaVersion: z.literal(PATTERN_DOCUMENT_VERSION),
    unit: z.literal("mm"),
    title: z.string(),
    category: garmentCategorySchema.optional(),
    sizeLabel: z.string().min(1),
    origin: documentOriginSchema,
    settings: z.object({ seamAllowanceMm: z.record(edgeKindSchema, z.number().min(0)) }),
    /** Named lengths; `expression` is reserved for P4 and unused today. */
    variables: z.array(
      z.object({
        id: idSchema,
        name: z.string().min(1),
        valueMm: z.number(),
        source: z.string().optional(),
        expression: z.string().optional(),
      }),
    ),
    layers: z
      .array(
        z.object({
          id: idSchema,
          name: z.string().min(1),
          visible: z.boolean(),
          locked: z.boolean(),
          kind: z.enum(["pieces", "construction", "reference"]),
        }),
      )
      .min(1),
    references: z.array(documentReferenceSchema),
    pieces: z.array(documentPieceSchema),
  })
  .superRefine((doc, ctx) => {
    const count = doc.pieces.reduce((sum, p) => sum + p.nodes.length, 0);
    if (count > PATTERN_DOCUMENT_MAX_NODES) ctx.addIssue({ code: "custom", message: "TOO_MANY_NODES" });
    if (new Set(doc.pieces.map((p) => p.id)).size !== doc.pieces.length)
      ctx.addIssue({ code: "custom", message: "DUPLICATE_PIECE_ID" });
    const layers = new Set(doc.layers.map((l) => l.id));
    for (const item of [...doc.pieces, ...doc.references]) {
      if (!layers.has(item.layerId)) ctx.addIssue({ code: "custom", message: "LAYER_MISSING" });
    }
  });

/** The whole editable pattern. */
export type PatternDocument = z.infer<typeof patternDocumentSchema>;

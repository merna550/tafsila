/** The document format: the hand-made square is valid and each broken copy is refused with its code. */
import { describe, expect, it } from "vitest";
import { squareDocument } from "../../test-fixtures/src/pattern-document";
import { designSpecSchema, garmentCategorySchema } from "./design-spec";
import { patternResultSchema } from "./pattern";
import {
  isWithinDocumentRange,
  PATTERN_DOCUMENT_MAX_NODES,
  type DocumentGuide,
  type DocumentLine,
  type DocumentNode,
  type DocumentPiece,
  type PatternDocument,
  patternDocumentSchema,
} from "./pattern-document";

const [square] = squareDocument.pieces as [DocumentPiece];
const layer = squareDocument.layers[0]!;
const lineNode: DocumentNode = { id: "a", at: { x: 0, y: 0 }, type: "corner" };
const line: DocumentLine = {
  id: "l1",
  layerId: "construction",
  nodes: [lineNode, { ...lineNode, id: "b", at: { x: 50, y: 0 } }],
};
const farLine: DocumentLine = {
  ...line,
  nodes: [lineNode, { ...lineNode, id: "b", at: { x: 30_000, y: 0 } }],
};
const guide: DocumentGuide = { id: "g1", axis: "x", atMm: 200 };

// The square with changed piece fields.
const withPiece = (changes: Partial<DocumentPiece>): PatternDocument => ({
  ...squareDocument,
  pieces: [{ ...square, ...changes }],
});

// Messages of the issues of a refused document.
const refusals = (doc: unknown): string[] => {
  const result = patternDocumentSchema.safeParse(doc);
  return result.success ? [] : result.error.issues.map((i) => i.message);
};

describe("patternDocumentSchema", () => {
  it("accepts the hand-made square, whose top edge crosses the start node", () => {
    expect(patternDocumentSchema.parse(squareDocument)).toEqual(squareDocument);
  });

  it("accepts an edge from a node to itself as the whole outline", () => {
    const edges = [{ id: "all", fromNode: "top-left", toNode: "top-left" }];
    expect(refusals(withPiece({ edges, notches: [] }))).toEqual([]);
  });

  it("accepts a seam whose partner is missing, because validation reports it", () => {
    const edges = square.edges.map((e) => ({ ...e, pairsWith: { pieceId: "gone", edgeId: "side" } }));
    expect(refusals(withPiece({ edges }))).toEqual([]);
  });

  it.each<[string, unknown]>([
    ["DUPLICATE_NODE_ID", withPiece({ nodes: [...square.nodes, square.nodes[0]!], edges: [], notches: [] })],
    [
      "DUPLICATE_EDGE_ID",
      withPiece({ edges: square.edges.map((e) => (e.id === "hem" ? { ...e, id: "side" } : e)), notches: [] }),
    ],
    ["DUPLICATE_NOTCH_ID", withPiece({ notches: [square.notches[0]!, square.notches[0]!] })],
    ["DUPLICATE_PIECE_ID", { ...squareDocument, pieces: [square, square] }],
    ["DUPLICATE_LAYER_ID", { ...squareDocument, layers: [layer, layer] }],
    [
      "EDGE_NODE_MISSING",
      withPiece({ edges: [...square.edges, { id: "x", fromNode: "gone", toNode: "top-left" }] }),
    ],
    [
      "EDGES_OVERLAP",
      withPiece({ edges: [...square.edges, { id: "x", fromNode: "top-middle", toNode: "top-right" }] }),
    ],
    ["NOTCH_EDGE_MISSING", withPiece({ notches: [{ ...square.notches[0]!, edgeId: "gone" }] })],
    [
      "NOTCH_PARTNER_MISSING",
      withPiece({ notches: [{ ...square.notches[0]!, pairsWith: { pieceId: "square", edgeId: "gone" } }] }),
    ],
    ["LAYER_MISSING", withPiece({ layerId: "gone" })],
    [
      "LAYER_MISSING",
      {
        ...squareDocument,
        references: [{ id: "r", layerId: "gone", assetId: "a", widthPx: 1, heightPx: 1, opacity: 1 }],
      },
    ],
    ["LAYER_MISSING", { ...squareDocument, lines: [{ ...line, layerId: "gone" }] }],
    ["DUPLICATE_LINE_ID", { ...squareDocument, lines: [line, line] }],
    ["DUPLICATE_NODE_ID", { ...squareDocument, lines: [{ ...line, nodes: [lineNode, lineNode] }] }],
    ["LINE_PIECE_MISSING", { ...squareDocument, lines: [{ ...line, pieceId: "gone" }] }],
    ["VALUE_OUT_OF_RANGE", { ...squareDocument, lines: [{ ...farLine, pieceId: "square" }] }],
    ["DUPLICATE_GUIDE_ID", { ...squareDocument, guides: [guide, guide] }],
    ["VALUE_OUT_OF_RANGE", { ...squareDocument, guides: [{ ...guide, atMm: 20_001 }] }],
    ["PIECE_ID_INVALID", withPiece({ id: "front/left" })],
    [
      "VALUE_OUT_OF_RANGE",
      withPiece({
        darts: [
          {
            id: "d",
            edgeId: "side",
            apex: { x: 1e200, y: 0 },
            legs: [
              { x: 0, y: 0 },
              { x: 0, y: 0 },
            ],
          },
        ],
      }),
    ],
    [
      "VALUE_OUT_OF_RANGE",
      {
        ...squareDocument,
        settings: { seamAllowanceMm: { side: 20_001, neckline: 1, armhole: 1, hem: 1, other: 1 } },
      },
    ],
  ])("refuses a document with %s", (code, doc) => {
    expect(refusals(doc)).toEqual([code]);
  });

  it("accepts the same notch id on two edges, as the engine writes it", () => {
    expect(refusals(withPiece({ notches: square.notches.map((n) => ({ ...n, id: "same" })) }))).toEqual([]);
  });

  it("refuses one node more than the limit", () => {
    const nodes = Array.from({ length: PATTERN_DOCUMENT_MAX_NODES + 1 }, (_, i) => ({
      ...square.nodes[0]!,
      id: `n${i}`,
    }));
    expect(refusals(withPiece({ nodes, edges: [], notches: [] }))).toEqual(["TOO_MANY_NODES"]);
  });

  it.each([Number.NaN, Number.POSITIVE_INFINITY])("refuses %s as a coordinate", (x) => {
    const nodes = square.nodes.map((n, i) => (i === 0 ? { ...n, at: { x, y: 0 } } : n));
    expect(refusals(withPiece({ nodes }))).toHaveLength(1);
  });

  it("counts the nodes of open lines too", () => {
    const nodes = Array.from({ length: PATTERN_DOCUMENT_MAX_NODES }, (_, i) => ({
      ...lineNode,
      id: `n${i}`,
    }));
    expect(refusals({ ...squareDocument, lines: [{ ...line, nodes }] })).toEqual(["TOO_MANY_NODES"]);
  });

  it("accepts internal and construction lines and guides, and refuses a line of one node", () => {
    const lines = [line, { ...line, id: "l2", pieceId: "square" }];
    const doc = { ...squareDocument, lines, guides: [guide, { ...guide, id: "g2", axis: "y" }] };
    expect(patternDocumentSchema.parse(doc)).toEqual(doc);
    expect(refusals({ ...squareDocument, lines: [{ ...line, nodes: [lineNode] }] })).toHaveLength(1);
  });

  it("does not limit where a construction line lies on the canvas", () => {
    expect(refusals({ ...squareDocument, lines: [farLine] })).toEqual([]);
  });

  it("does not limit where a piece lies on the canvas", () => {
    expect(refusals(withPiece({ placement: { x: 50_000, y: 0, rotationDeg: 0 } }))).toEqual([]);
  });
});

describe("isWithinDocumentRange", () => {
  it("looks into lists and objects and refuses NaN", () => {
    expect(isWithinDocumentRange([{ a: [20_000, -20_000, "x", null, undefined] }])).toBe(true);
    expect(isWithinDocumentRange([{ a: [Number.NaN] }])).toBe(false);
  });
});

describe("the category other", () => {
  it("is a pattern category and not a garment to design", () => {
    expect(patternResultSchema.shape.meta.shape.category.safeParse("other").success).toBe(true);
    expect(garmentCategorySchema.safeParse("other").success).toBe(false);
    expect(designSpecSchema.shape.category.safeParse("other").success).toBe(false);
  });
});

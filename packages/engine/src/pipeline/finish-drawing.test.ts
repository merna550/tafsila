/** Finishing pieces without a design (issue #548): cut line, box, labels and failing checks. */
import { DEFAULT_SEAM_ALLOWANCE_MM, patternResultSchema } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import { cubicSeg, lineSeg } from "../geometry";
import { rectanglePath, validationPiece } from "../validation/test-support";
import type { PieceDraft } from "./draft-context";
import { type DrawingInput, finishDrawing, finishOutline } from "./finish-drawing";

const WIDTH_MM = 200;
const HEIGHT_MM = 300;
// Same allowance on every kind.
const allowance = (mm: number): DrawingInput["seamAllowance"] => ({
  defaultsMm: { side: mm, neckline: mm, armhole: mm, hem: mm, other: mm },
  perEdgeMm: {},
});

/** A drawn rectangle without named edges, cut line or labels. */
const drawn: PieceDraft = {
  ...validationPiece({ stitchPath: rectanglePath(WIDTH_MM, HEIGHT_MM), edges: [] }),
  cutPath: undefined,
  labels: undefined,
  bbox: undefined,
};

// A drawing with one piece.
const drawing = (piece: PieceDraft, changes: Partial<DrawingInput> = {}): DrawingInput => ({
  drafts: [piece],
  seamAllowance: allowance(15),
  category: "other",
  sizeLabel: "M",
  createdFrom: "hash",
  relabel: true,
  ...changes,
});

describe("finishDrawing", () => {
  it("gives a 200 x 300 mm rectangle with 15 mm a 230 x 330 mm box and a passing report", () => {
    const result = finishDrawing(drawing(drawn));
    expect(result.pieces[0]!.bbox.widthMm).toBeCloseTo(230, 6);
    expect(result.pieces[0]!.bbox.heightMm).toBeCloseTo(330, 6);
    expect(result.validation.status).toBe("pass");
    expect(result.pieces[0]!.labels.map((l) => l.kind)).toEqual(["name", "cut", "size", "scale-square"]);
    expect(patternResultSchema.safeParse(result).success).toBe(true);
  });

  it("keeps the labels it is given when it must not place them again", () => {
    const label = {
      id: "name",
      kind: "name" as const,
      text: { ar: "ا", en: "a" },
      at: { x: 1, y: 2 },
      rotationDeg: 0,
    };
    const result = finishDrawing(drawing({ ...drawn, labels: [label] }, { relabel: false }));
    expect(result.pieces[0]!.labels).toEqual([label]);
  });

  it("reports a curve tighter than its allowance instead of throwing", () => {
    // A deep bay, 10 mm wide with an end of about 5 mm radius, in the right side; 30 mm of allowance cannot follow it.
    const bay: PieceDraft = {
      ...drawn,
      stitchPath: [
        lineSeg({ x: 0, y: 0 }, { x: 200, y: 0 }),
        lineSeg({ x: 200, y: 0 }, { x: 200, y: 145 }),
        cubicSeg({ x: 200, y: 145 }, { x: 100, y: 145 }, { x: 100, y: 155 }, { x: 200, y: 155 }),
        lineSeg({ x: 200, y: 155 }, { x: 200, y: 300 }),
        lineSeg({ x: 200, y: 300 }, { x: 0, y: 300 }),
        lineSeg({ x: 0, y: 300 }, { x: 0, y: 0 }),
      ],
    };
    expect(finishOutline(bay, allowance(30)).cutLine).toBe("failed");
    const result = finishDrawing(drawing(bay, { seamAllowance: allowance(30) }));
    expect(result.validation.status).toBe("fail");
    expect(result.validation.checks.map((c) => c.code)).toContain("STRUCT_MISSING_SA");
    expect(patternResultSchema.safeParse(result).success).toBe(true);
  });

  it("writes the partner of a paired notch on the other piece", () => {
    const pair = (pieceId: string): PieceDraft["edges"] => [
      {
        id: "side",
        fromSegment: 1,
        toSegment: 1,
        kind: "side",
        seamAllowanceMm: 0,
        pairsWith: { pieceId, edgeId: "side" },
      },
    ];
    const notch = { id: "n", edgeId: "side", atMm: 100, pairsWith: { pieceId: "back", edgeId: "side" } };
    const front = { ...drawn, edges: pair("back"), notches: [notch] };
    const back = { ...drawn, id: "back", edges: pair("front") };
    const result = finishDrawing({
      ...drawing(front),
      drafts: [front, back],
      seamAllowance: { defaultsMm: DEFAULT_SEAM_ALLOWANCE_MM, perEdgeMm: {} },
    });
    expect(result.pieces[1]!.notches).toMatchObject([{ id: "n", edgeId: "side", atMm: 100 }]);
    expect(result.validation.status).toBe("pass");
  });

  it("lets a programming error through", () => {
    expect(() => finishOutline({ ...drawn, stitchPath: undefined as never }, allowance(15))).toThrow(
      TypeError,
    );
  });
});

import type { PatternDocument, Point } from "@tafsila/schemas";
import { squareDocument } from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import {
  canStart,
  drawnFrom,
  finishSketch,
  pointAfter,
  shapeOf,
  shownDegrees,
  sketchNodes,
  stepBetween,
} from "./sketch";
import { placePoint, type PlaceOptions } from "./sketch-place";

const at = (x: number, y: number): { at: Point } => ({ at: { x, y } });
const NOTHING = { activeLayerId: undefined, pieceId: undefined };
const locked = (kind: "pieces" | "construction"): PatternDocument => ({
  ...squareDocument,
  layers: squareDocument.layers.map((layer) => (layer.kind === kind ? { ...layer, locked: true } : layer)),
});

describe("stepBetween and pointAfter", () => {
  it("undo each other, with 0 to the right and 90 down", () => {
    const from = { x: 10, y: 10 };
    expect(stepBetween(from, { x: 10, y: 60 })).toEqual({ mm: 50, deg: 90 });
    const to = pointAfter(from, 50, 90);
    expect(to.x).toBeCloseTo(10);
    expect(to.y).toBeCloseTo(60);
  });
});

describe("shownDegrees", () => {
  it("has no minus sign and no minus zero", () => {
    expect([-34, -0.2, 359.8, 90].map(shownDegrees)).toEqual([326, 0, 0, 90]);
  });
});

describe("sketchNodes", () => {
  it("mirrors the handle of a polygon point", () => {
    const [node] = sketchNodes("polygon", [{ at: { x: 0, y: 0 }, out: { x: 10, y: 5 } }], "open");
    expect(node).toMatchObject({ type: "symmetric", in: { x: -10, y: -5 }, out: { x: 10, y: 5 } });
  });

  it("needs two points for a rectangle and a circle", () => {
    expect(sketchNodes("rectangle", [at(0, 0)], "closed")).toEqual([]);
    expect(sketchNodes("rectangle", [at(0, 0), at(100, 50)], "closed")).toHaveLength(4);
    expect(sketchNodes("circle", [at(0, 0), at(30, 40)], "closed")).toHaveLength(4);
  });
});

describe("drawnFrom", () => {
  it("knows the direction in which the line arrives", () => {
    expect(drawnFrom([])).toBeUndefined();
    expect(drawnFrom([at(0, 0)])).toEqual({ at: { x: 0, y: 0 } });
    expect(drawnFrom([at(0, 0), at(0, 10)])).toEqual({ at: { x: 0, y: 10 }, sideDeg: 90 });
  });
});

describe("shapeOf", () => {
  it("closes shapes, and a polygon while the switch is on", () => {
    expect(shapeOf("circle", false)).toBe("closed");
    expect(shapeOf("polygon", true)).toBe("closed");
    expect(shapeOf("polygon", false)).toBe("open");
    expect(shapeOf("curve", true)).toBe("open");
  });
});

describe("finishSketch", () => {
  const triangle = [at(500, 0), at(600, 0), at(600, 100)];

  it("makes a piece of a closed line and chooses it", () => {
    const made = finishSketch(squareDocument, { tool: "polygon", points: triangle }, "closed", NOTHING);
    if (!("command" in made) || made.command.type !== "add-piece") throw new Error("no piece");
    expect(made.selection).toEqual({ pieceId: made.command.payload.piece.id });
  });

  it("refuses what cannot be a piece or a line", () => {
    const small = [at(0, 0), at(1, 0), at(1, 1)];
    for (const points of [[], triangle.slice(0, 2), small])
      expect(finishSketch(squareDocument, { tool: "polygon", points }, "closed", NOTHING)).toEqual({
        problem: "tooSmall",
      });
    expect(finishSketch(squareDocument, { tool: "line", points: [at(0, 0)] }, "open", NOTHING)).toEqual({
      problem: "tooSmall",
    });
  });

  it("gives an open line to the chosen piece only when it starts on it", () => {
    const line = (points: { at: Point }[]): unknown => {
      const made = finishSketch(squareDocument, { tool: "line", points }, "open", {
        ...NOTHING,
        pieceId: "square",
      });
      return "command" in made && made.command.type === "add-line" && made.command.payload.line.pieceId;
    };
    expect(line([at(50, 50), at(150, 50)])).toBe("square");
    expect(line([at(500, 50), at(600, 50)])).toBeUndefined();
  });

  it("does not draw on a locked layer", () => {
    expect(finishSketch(locked("pieces"), { tool: "polygon", points: triangle }, "closed", NOTHING)).toEqual({
      problem: "layerClosed",
    });
    expect(canStart(locked("pieces"), "polygon", undefined)).toBe(false);
    expect(canStart(locked("pieces"), "line", undefined)).toBe(true);
    expect(canStart(locked("construction"), "line", undefined)).toBe(false);
  });
});

describe("placePoint", () => {
  const options: PlaceOptions = {
    isSnapOn: true,
    isGridOn: false,
    areGuidesOn: true,
    isAngleStepOn: false,
    hidden: new Set(),
    pieceId: undefined,
    isShift: false,
  };
  const viewport = { zoom: 1, tx: 0, ty: 0 };
  const guides = { ...squareDocument, guides: [{ id: "g", axis: "x", atMm: 500 }] } as PatternDocument;
  const place = (
    points: { at: Point }[],
    to: Point,
    more: Partial<PlaceOptions> = {},
    tool: "polygon" | "rectangle" | "line" = "polygon",
  ): ReturnType<typeof placePoint> =>
    placePoint(
      guides,
      { tool, points, hover: null },
      { viewport, pointer: { at: to, pointerType: "mouse" } },
      { ...options, ...more },
    );

  it("closes on the first point, but not a straight line", () => {
    const points = [at(400, 400), at(600, 400), at(600, 600)];
    expect(place(points, { x: 404, y: 402 })).toMatchObject({ at: { x: 400, y: 400 }, closes: true });
    expect(place(points, { x: 404, y: 402 }, {}, "line").closes).toBe(false);
    expect(place(points.slice(0, 1), { x: 404, y: 402 }).closes).toBe(false);
  });

  it("keeps 45 degrees with Shift, 15 with the switch, and squares a rectangle", () => {
    const from = [at(700, 700)];
    expect(place(from, { x: 800, y: 704 }, { isShift: true }).at.y).toBeCloseTo(700);
    const { deg } = stepBetween(from[0]!.at, place(from, { x: 800, y: 730 }, { isAngleStepOn: true }).at);
    expect(deg).toBeCloseTo(15);
    expect(place(from, { x: 800, y: 730 }, { isShift: true }, "rectangle").at).toEqual({ x: 800, y: 800 });
  });

  it("snaps to a guide that is shown", () => {
    expect(place([], { x: 503, y: 777 })).toMatchObject({ at: { x: 500 }, snap: { guideId: "g" } });
    expect(place([], { x: 503, y: 777 }, { areGuidesOn: false }).snap).toBeNull();
    expect(place([], { x: 503, y: 777 }, { isSnapOn: false }).at.x).toBe(503);
  });
});

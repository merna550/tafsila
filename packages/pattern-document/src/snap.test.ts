/** What a dragged node snaps to, and in which order (FR-EDIT-03). */
import type { DocumentLine, DocumentPiece, PatternDocument } from "@tafsila/schemas";
import { squareDocument } from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import { canvasToPiece, pieceToCanvas } from "./placement";
import { lockDirection, snapPoint, type SnapQuery } from "./snap";

// A 200 x 100 mm rectangle at (1000, 0) on the canvas, and a small one far below it.
const rectangle = (id: string, x: number, y: number): DocumentPiece => ({
  ...squareDocument.pieces[0]!,
  id,
  placement: { x, y, rotationDeg: 0 },
  edges: [],
  notches: [],
  nodes: [
    { id: "a", at: { x: 0, y: 0 }, type: "corner" },
    { id: "b", at: { x: 200, y: 0 }, type: "corner" },
    { id: "c", at: { x: 200, y: 100 }, type: "corner" },
    { id: "d", at: { x: 0, y: 100 }, type: "corner" },
  ],
});
const doc: PatternDocument = {
  ...squareDocument,
  pieces: [rectangle("one", 1000, 0), rectangle("two", 1000, 503)],
};
const query = (x: number, y: number, more: Partial<SnapQuery> = {}): SnapQuery => ({
  pieceId: "one",
  nodeId: "a",
  at: { x, y },
  radiusMm: 3,
  gridMm: 10,
  ...more,
});

describe("snapPoint", () => {
  it("prefers a node 2 mm away to a grid line 1 mm away", () => {
    expect(snapPoint(doc, query(1198, 101))).toEqual({ kind: "point", at: { x: 1200, y: 100 }, guides: [] });
  });

  it("snaps to a node of another piece, unless that piece is hidden", () => {
    expect(snapPoint(doc, query(1001, 502))?.at).toEqual({ x: 1000, y: 503 });
    expect(snapPoint(doc, query(1101, 604, { hidden: new Set(["two"]) }))?.kind).not.toBe("middle");
    expect(snapPoint(doc, query(1101, 604))).toMatchObject({ kind: "middle", at: { x: 1100, y: 603 } });
  });

  it("finds the middle of a straight side that does not touch the moved node", () => {
    expect(snapPoint(doc, query(1201, 51))).toEqual({ kind: "middle", at: { x: 1200, y: 50 }, guides: [] });
    expect(snapPoint(doc, query(1101, 1, { gridMm: null }))).toMatchObject({ kind: "align" });
  });

  it("lines up with a node of the same piece and gives the guide", () => {
    expect(snapPoint(doc, query(1150, 98))).toEqual({
      kind: "align",
      at: { x: 1150, y: 100 },
      guides: [{ from: { x: 1200, y: 100 }, to: { x: 1150, y: 100 } }],
    });
    expect(snapPoint(doc, query(1001, 1))).toMatchObject({ at: { x: 1000, y: 0 }, guides: [{}, {}] });
  });

  it("falls back to the grid, and to nothing when the grid is off or too far", () => {
    expect(snapPoint(doc, query(1051, 41))).toEqual({ kind: "grid", at: { x: 1050, y: 40 }, guides: [] });
    expect(snapPoint(doc, query(1051, 41, { gridMm: null }))).toBeNull();
    expect(snapPoint(doc, query(1055, 45))).toBeNull();
  });

  it("refuses a place that is not a number", () => {
    expect(snapPoint(doc, query(Number.NaN, 0))).toBeNull();
  });
});

const construction = { id: "construction", name: "Lines", kind: "construction" as const };
const line = (id: string, points: readonly [number, number][], pieceId?: string): DocumentLine => ({
  id,
  layerId: "construction",
  ...(pieceId ? { pieceId } : {}),
  nodes: points.map(([x, y], i) => ({ id: `n${i}`, at: { x, y }, type: "corner" })),
});
const drawing = (changes: Partial<PatternDocument>): PatternDocument => ({ ...doc, ...changes });
// A query while drawing: no moved node.
const pointer = (x: number, y: number, more: Partial<SnapQuery> = {}): SnapQuery => ({
  at: { x, y },
  radiusMm: 3,
  gridMm: null,
  ...more,
});

describe("crossings", () => {
  const guides = [
    { id: "gx", axis: "x" as const, atMm: 200 },
    { id: "gy", axis: "y" as const, atMm: 225 },
  ];

  it("finds the crossing of two guides, as on the board", () => {
    expect(snapPoint(drawing({ guides }), pointer(201, 224))).toEqual({
      kind: "intersection",
      at: { x: 200, y: 225 },
      guides: [],
    });
  });

  it("finds the crossing of a side and a guide, and of two lines", () => {
    const upright = [{ id: "g", axis: "x" as const, atMm: 1040 }];
    expect(snapPoint(drawing({ guides: upright }), pointer(1041, 1))).toMatchObject({
      kind: "intersection",
      at: { x: 1040, y: 0 },
    });
    const lines = [
      line("a", [
        [0, 0],
        [100, 100],
      ]),
      line("b", [
        [0, 100],
        [100, 0],
        [300, 0],
      ]),
    ];
    const crossing = snapPoint(drawing({ lines }), pointer(51, 49));
    expect(crossing?.kind).toBe("intersection");
    expect(crossing?.at.x).toBeCloseTo(50, 9);
  });

  it("prefers a node at the same distance", () => {
    const upright = [{ id: "g", axis: "x" as const, atMm: 1196 }];
    expect(snapPoint(drawing({ guides: upright }), pointer(1198, 1))).toMatchObject({ kind: "point" });
  });

  it("leaves out the two sides of the moved node and its neighbours", () => {
    const upright = [{ id: "g", axis: "x" as const, atMm: 1100 }];
    // The side from a to b moves with a; without a moved node the crossing is found.
    expect(snapPoint(drawing({ guides: upright }), query(1101, 1))?.kind).toBe("align");
    expect(snapPoint(drawing({ guides: upright }), pointer(1101, 1))?.kind).toBe("intersection");
    // A guide through b would put a on top of it.
    const through = [
      { id: "g", axis: "x" as const, atMm: 1200 },
      { id: "h", axis: "y" as const, atMm: 0 },
    ];
    expect(snapPoint(drawing({ guides: through }), query(1199, 1))?.kind).not.toBe("intersection");
  });

  // A curve of about 300 mm.
  const curve = (id: string): DocumentLine => ({
    id,
    layerId: "construction",
    nodes: [
      { id: "a", at: { x: 0, y: 0 }, out: { x: 100, y: 0 }, type: "corner" },
      { id: "b", at: { x: 200, y: 200 }, in: { x: 200, y: 100 }, type: "corner" },
    ],
  });

  it("skips two curves that lie on each other", () => {
    const lines = [curve("a"), curve("b")];
    // The middle of the curve: (0 + 3*100 + 3*200 + 200) / 8 and (0 + 0 + 3*100 + 200) / 8.
    expect(snapPoint(drawing({ lines }), pointer(138, 62))).toBeNull();
  });

  it("finds where two curves and where a curve and a line cross", () => {
    const flipped = curve("b").nodes.map((n) => ({
      ...n,
      at: { ...n.at, y: 125 - n.at.y },
      ...(n.in ? { in: { ...n.in, y: 125 - n.in.y } } : {}),
      ...(n.out ? { out: { ...n.out, y: 125 - n.out.y } } : {}),
    }));
    const two = snapPoint(
      drawing({ lines: [curve("a"), { ...curve("b"), nodes: flipped }] }),
      pointer(138, 61),
    );
    expect(two?.kind).toBe("intersection");
    expect(two?.at.x).toBeCloseTo(137.5, 2);
    expect(two?.at.y).toBeCloseTo(62.5, 2);
    const level = [{ id: "g", axis: "y" as const, atMm: 62.5 }];
    const one = snapPoint(drawing({ lines: [curve("a")], guides: level }), pointer(138, 61));
    expect(one?.at.x).toBeCloseTo(137.5, 6);
  });
});

describe("open lines", () => {
  const internal = line(
    "in",
    [
      [50, 50],
      [90, 50],
    ],
    "one",
  );

  it("give their nodes and middles; an internal line lies with its piece", () => {
    const lines = [internal];
    expect(snapPoint(drawing({ lines }), pointer(1051, 51))).toMatchObject({
      kind: "point",
      at: { x: 1050, y: 50 },
    });
    expect(snapPoint(drawing({ lines }), pointer(1071, 51))).toMatchObject({
      kind: "middle",
      at: { x: 1070, y: 50 },
    });
    const hidden = new Set(["one"]);
    expect(snapPoint(drawing({ lines }), pointer(1051, 51, { hidden }))).toBeNull();
  });

  it("line a moved end up with the other nodes, and an end has one neighbour", () => {
    const free = line("free", [
      [0, 0],
      [40, 0],
      [80, 30],
    ]);
    const moved = { lineId: "free", nodeId: "n0" };
    expect(snapPoint(drawing({ lines: [free] }), pointer(79, 31, moved))?.kind).toBe("point");
    expect(snapPoint(drawing({ lines: [free] }), pointer(41, 200, moved))).toEqual({
      kind: "align",
      at: { x: 40, y: 200 },
      guides: [{ from: { x: 40, y: 0 }, to: { x: 40, y: 200 } }],
    });
    // The side that moves gives no middle, the other one does.
    expect(snapPoint(drawing({ lines: [free] }), pointer(20, 1, moved))?.kind).toBe("align");
    expect(snapPoint(drawing({ lines: [free] }), pointer(60, 14, moved))?.kind).toBe("middle");
  });

  it("are not snapped to on a hidden layer, but on a locked one", () => {
    const at = pointer(1051, 51);
    const layers = (visible: boolean, locked: boolean) => [
      squareDocument.layers[0]!,
      { ...construction, visible, locked },
    ];
    expect(snapPoint(drawing({ lines: [internal], layers: layers(false, false) }), at)).toBeNull();
    expect(snapPoint(drawing({ lines: [internal], layers: layers(true, true) }), at)?.kind).toBe("point");
    const hiddenPieces = [{ ...squareDocument.layers[0]!, visible: false }, squareDocument.layers[1]!];
    expect(snapPoint(drawing({ layers: hiddenPieces }), pointer(1199, 1))).toBeNull();
  });
});

describe("directions from the last point drawn", () => {
  const from = { at: { x: 0, y: 0 }, sideDeg: 30 };
  const along = (deg: number, mm: number): [number, number] => [
    mm * Math.cos((deg * Math.PI) / 180),
    mm * Math.sin((deg * Math.PI) / 180),
  ];

  it.each([
    ["perpendicular", 120],
    ["perpendicular the other way", -60],
    ["parallel", 30],
  ])("are %s to the side that ends there", (_name, deg) => {
    const snap = snapPoint(doc, pointer(...along(deg + 1, 100), { from }));
    const [x, y] = along(deg, 100 * Math.cos(Math.PI / 180));
    expect(snap?.kind).toBe("align");
    expect(snap?.at.x).toBeCloseTo(x, 9);
    expect(snap?.at.y).toBeCloseTo(y, 9);
    expect(snap?.guides).toEqual([{ from: from.at, to: snap?.at }]);
  });

  it("are level and upright without a side, and none close to the point", () => {
    expect(snapPoint(doc, pointer(100, 2, { from: { at: from.at } }))).toMatchObject({
      kind: "align",
      at: { x: 100, y: 0 },
    });
    expect(snapPoint(doc, pointer(...along(75, 100), { from }))).toBeNull();
  });

  it("give way to a nearer alignment", () => {
    const near = { at: { x: 0, y: 0 }, sideDeg: 1 };
    expect(snapPoint(doc, pointer(100, 0.5, { from: near }))?.at).toEqual({ x: 100, y: 0 });
    expect(snapPoint(doc, pointer(100, 1.5, { from: near }))?.at.y).toBeCloseTo(1.745, 2);
  });

  it("are kept to steps of 45 degrees with Shift", () => {
    expect(lockDirection({ x: 10, y: 10 }, { x: 110, y: 15 })).toEqual({ x: 110, y: 10 });
    const diagonal = lockDirection({ x: 0, y: 0 }, { x: 90, y: 110 });
    expect(diagonal.x).toBeCloseTo(100, 9);
    expect(diagonal.y).toBeCloseTo(100, 9);
  });
});

describe("a guide", () => {
  const guides = [
    { id: "far", axis: "x" as const, atMm: 52 },
    { id: "near", axis: "x" as const, atMm: 49 },
  ];

  it("holds the point after everything but the grid, and is named", () => {
    expect(snapPoint(drawing({ guides }), pointer(50, 303, { gridMm: 10 }))).toEqual({
      kind: "align",
      at: { x: 49, y: 303 },
      guides: [],
      guideId: "near",
    });
  });
});

describe("placement", () => {
  it("goes to the canvas and back, also for a turned piece", () => {
    const placement = { x: 40, y: -10, rotationDeg: 90 };
    const there = pieceToCanvas(placement, { x: 10, y: 0 });
    expect(there.x).toBeCloseTo(40, 9);
    expect(there.y).toBeCloseTo(0, 9);
    const back = canvasToPiece(placement, there);
    expect(back.x).toBeCloseTo(10, 9);
    expect(back.y).toBeCloseTo(0, 9);
  });
});

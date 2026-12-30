import { signedArea } from "@tafsila/engine/geometry";
import { describe, expect, it } from "vitest";
import { fileOf, MM_ROOT, type TestShape } from "../test-support/svg-file";
import { ImportError } from "./errors";
import { readSvgDrawing } from ".";
import { IMPORT_GEOMETRY_LIMITS } from "./limits";
import { boundsOf, flattened } from "./lines";
import type { SvgRoot } from "./types";

const SQUARE = "M10 10h100v100h-100z";
const read = (shapes: readonly TestShape[], root?: SvgRoot, groups?: Parameters<typeof fileOf>[2]) =>
  readSvgDrawing(fileOf(shapes, root, groups));
// Width and height of each piece, rounded to 0.0001 mm.
const sizes = (shapes: readonly TestShape[], root?: SvgRoot) =>
  read(shapes, root).pieces.map((p) => [p.widthMm, p.heightMm].map((mm) => Math.round(mm * 1e4) / 1e4));
const codeOf = (run: () => unknown): string => {
  try {
    run();
  } catch (error) {
    return error instanceof ImportError ? error.code : String(error);
  }
  return "none";
};
// A square of side 10 whose left top corner is at a place.
const small = (x: number, y: number, side = 10): TestShape => [
  "rect",
  { x: `${x}`, y: `${y}`, width: `${side}`, height: `${side}` },
];

describe("a 100 mm square is 100 mm however it is written", () => {
  it.each<[string, TestShape[]]>([
    ["path", [["path", { d: SQUARE }]]],
    ["path that ends on its start without Z", [["path", { d: "M0 0L100 0 100 100 0 100 0 0" }]]],
    ["polygon", [["polygon", { points: "0,0 100,0 100,100 0,100" }]]],
    ["polygon with packed numbers", [["polygon", { points: "50-50 50 50-50 50-50-50" }]]],
    ["closed polyline", [["polyline", { points: "0 0 100 0 100 100 0 100 0 0" }]]],
    ["rect", [small(0, 0, 100)]],
    [
      "four lines, in any order and direction",
      [
        ["line", { x1: "0", y1: "0", x2: "100", y2: "0" }],
        ["line", { x1: "0", y1: "100", x2: "100", y2: "100" }],
        ["line", { x1: "100", y1: "0", x2: "100", y2: "100" }],
        ["line", { x1: "0", y1: "100", x2: "0", y2: "0" }],
      ],
    ],
    [
      "rect of half the size, moved, turned and doubled",
      [["rect", { width: "50", height: "50" }, { transform: "translate(20) rotate(90) scale(2)" }]],
    ],
  ])("%s", (_, shapes) => {
    expect(sizes(shapes)).toEqual([[100, 100]]);
  });

  it.each<[string, SvgRoot, boolean]>([
    ["mm", { width: "200mm", height: "200mm", viewBox: "0 0 200 200" }, true],
    ["cm", { width: "20cm", height: "20cm", viewBox: "0 0 200 200" }, true],
    ["in", { width: `${200 / 25.4}in`, height: `${200 / 25.4}in`, viewBox: "0 0 200 200" }, true],
    ["pt", { width: `${(200 / 25.4) * 72}pt`, viewBox: "0 0 200 200" }, true],
    [
      "px",
      { width: `${(200 / 25.4) * 96}px`, height: `${(200 / 25.4) * 96}`, viewBox: "0 0 200 200" },
      false,
    ],
    ["a letterbox", { width: "900mm", height: "200mm", viewBox: "0 0 200 200" }, true],
    [
      "slice",
      { width: "100mm", height: "200mm", viewBox: "0 0 200 200", preserveAspectRatio: "xMidYMid slice" },
      true,
    ],
  ])("in %s", (_, root, isKnown) => {
    expect(sizes([["path", { d: SQUARE }]], root)).toEqual([[100, 100]]);
    expect(read([["path", { d: SQUARE }]], root).isSizeKnown).toBe(isKnown);
  });

  it("uses 96 dots per inch and asks when the file says nothing usable", () => {
    const side = (100 * 25.4) / 96;
    for (const root of [
      {},
      { viewBox: "0 0 100 100" },
      { width: "100%", viewBox: "0 0 100 100" },
      { width: "-5mm" },
      { width: "5em" },
    ]) {
      const { pieces, isSizeKnown } = read([["path", { d: SQUARE }]], root);
      expect(pieces[0]!.widthMm).toBeCloseTo(side, 6);
      expect(isSizeKnown).toBe(false);
    }
    expect(read([["path", { d: SQUARE }]], { width: "9mm", viewBox: "0 0 0 5" }).isSizeKnown).toBe(false);
  });

  it("stretches each axis on its own only when the file says so", () => {
    const root = { width: "200mm", height: "100mm", viewBox: "0 0 100 100", preserveAspectRatio: "none" };
    expect(sizes([["path", { d: SQUARE }]], root)).toEqual([[200, 100]]);
  });
});

describe("curves", () => {
  // Largest distance of the drawn line from a circle around a centre.
  const roundness = (shape: TestShape, center: number, radius: number): number => {
    const [piece] = read([shape]).pieces;
    return flattened(piece!.outline, 0.0005).reduce(
      (most, { x, y }) => Math.max(most, Math.abs(Math.hypot(x - center, y - center) - radius)),
      0,
    );
  };

  it("keeps circles and arcs within 0.02 mm, also at the size of a circle skirt", () => {
    expect(roundness(["circle", { cx: "60", cy: "60", r: "50" }], 60, 50)).toBeLessThan(0.001);
    expect(roundness(["circle", { cx: "900", cy: "900", r: "900" }], 900, 900)).toBeLessThan(0.02);
    expect(roundness(["path", { d: "M10 60a50 50 0 1 1 100 0A50 50 0 0 1 10 60" }], 60, 50)).toBeLessThan(
      0.001,
    );
    // Radii that are too small grow to fit, and the sweep flag chooses the side.
    expect(roundness(["path", { d: "M10 60A1 1 0 0 0 110 60A1 1 0 0 0 10 60" }], 60, 50)).toBeLessThan(0.001);
  });

  it("draws the arc the two flags name", () => {
    const heights = ["0 0", "0 1", "1 0", "1 1"].map((flags) => {
      const box = boundsOf(
        flattened(read([["path", { d: `M0 0A50 50 0 ${flags} 80 0Z` }]]).pieces[0]!.outline, 0.001),
      );
      return [Math.round(box.minY), Math.round(box.maxY)];
    });
    expect(heights).toEqual([
      [0, 20],
      [-20, 0],
      [0, 80],
      [-80, 0],
    ]);
  });

  it("reads ellipses, round corners and turned arcs", () => {
    expect(sizes([["ellipse", { cx: "0", cy: "0", rx: "50", ry: "20" }]])).toEqual([[100, 40]]);
    const area = (attributes: Record<string, string>): number =>
      Math.abs(signedArea(flattened(read([["rect", attributes]]).pieces[0]!.outline, 0.0001)));
    expect(area({ width: "100", height: "50", rx: "10" })).toBeCloseTo(5000 - (4 - Math.PI) * 100, 1);
    expect(area({ width: "100", height: "50", rx: "auto", ry: "10" })).toBeCloseTo(
      5000 - (4 - Math.PI) * 100,
      1,
    );
    expect(area({ width: "100", height: "50", rx: "0" })).toBe(5000);
    const turned = read([["path", { d: "M0 0A50 20 90 0 1 0 100A50 20 90 0 1 0 0" }]]).pieces[0]!;
    expect(turned.widthMm).toBeCloseTo(40, 2);
  });

  it("raises quadratics exactly and follows short curves", () => {
    const [quadratic] = read([["path", { d: "M0 0Q50 100 100 0Z" }]]).pieces;
    expect(quadratic!.heightMm).toBeCloseTo(50, 2);
    expect(sizes([["path", { d: "M0 0q25 50 50 0t50 0V100H0Z" }]])[0]![0]).toBe(100);
    expect(sizes([["path", { d: "M0 0c0 0 10 0 50 0s50 0 50 0V100H0Z" }]])).toEqual([[100, 100]]);
  });
});

describe("joining and choosing", () => {
  it("reads a move after a closed part from where that part started", () => {
    const { pieces } = read([["path", { d: "M0 0h10v10z m20 0h5v5z" }]]);
    expect(pieces.map((p) => p.outline[0]!.from)).toEqual([
      { x: 0, y: 0 },
      { x: 20, y: 0 },
    ]);
  });

  it("does not guess when an end touches two others", () => {
    const sides: TestShape[] = [
      ["path", { d: "M0 0H100V100" }],
      ["path", { d: "M100 100H0V0" }],
    ];
    expect(read(sides).pieces).toHaveLength(1);
    const extra: TestShape = ["path", { d: "M100 100L150 150" }];
    expect(codeOf(() => read([...sides, extra]))).toBe("IMPORT_NO_PIECES");
  });

  it("does not join ends that are apart", () => {
    const { pieces, leftOut } = read([small(0, 0, 100), ["path", { d: "M200 0H300V100H200V0.1" }]]);
    expect(pieces).toHaveLength(1);
    expect(leftOut.lines).toBe(1);
  });

  it("leaves small and inner lines out and counts them", () => {
    const front = small(0, 0, 200);
    const pocket = small(50, 50, 60);
    const button = small(300, 0, 5);
    const { pieces, leftOut } = read([front, pocket, button, ["path", { d: "M0 0L20 20" }]]);
    expect(pieces).toHaveLength(1);
    expect(pieces[0]!.inner).toBeUndefined();
    expect(leftOut).toEqual({ lines: 3, texts: 0, images: 0, copies: 0, styles: 0, unreadable: 0 });
  });

  it("takes a stitch line inside its cut line as one piece with two lines, also when they touch at a fold", () => {
    const cut: TestShape = ["path", { d: "M0 0H100V200H0Z" }, { name: "Front" }];
    const { pieces, leftOut } = read([["path", { d: "M0 10H90V190H0Z" }], cut]);
    expect(pieces).toHaveLength(1);
    expect(pieces[0]).toMatchObject({ name: "Front", widthMm: 100 });
    expect(boundsOf(flattened(pieces[0]!.inner!, 1)).maxX).toBe(90);
    expect(leftOut.lines).toBe(0);
  });

  it("marks a frame of the page and does not measure the others by it", () => {
    const { pieces } = read([small(0, 0, 1000), small(20, 20, 100), small(20, 200, 90)]);
    expect(pieces.map((p) => p.isPageFrame)).toEqual([true, false, false]);
  });

  it("takes a line that is drawn twice once", () => {
    const { pieces, leftOut } = read([small(0, 0, 100), small(0, 0, 100)]);
    expect(pieces).toHaveLength(1);
    expect(leftOut.lines).toBe(1);
  });

  it("applies the transforms of the groups from the outside in", () => {
    const groups = [
      { parent: -1, transform: "scale(2)" },
      { parent: 0, transform: "translate(10,0)" },
    ];
    const [piece] = read([["rect", { width: "50", height: "50" }, { group: 1 }]], MM_ROOT, groups).pieces;
    expect(piece!.outline[0]!.from).toEqual({ x: 20, y: 0 });
    expect(piece!.widthMm).toBe(100);
  });
});

describe("text that is not understood", () => {
  it.each<[string, TestShape]>([
    ["path data that breaks off", ["path", { d: "M0 0H50V50H" }]],
    ["path data with a word", ["path", { d: "M0 0H50V50H0 url(x)" }]],
    ["a command SVG does not have", ["path", { d: "M0 0R10 10 20 20 30 0Z" }]],
    ["a number that overflows", ["path", { d: "M0 0H1e999V50Z" }]],
    ["steps that overflow", ["path", { d: "M0 0h1e308h1e308v5z" }]],
    ["a percentage", ["rect", { width: "50%", height: "50" }]],
    ["half a point", ["polygon", { points: "0 0 50 0 50" }]],
    ["path commands as points", ["polygon", { points: "0 0 L 50 0 50 50" }]],
    ["an unknown transform", ["rect", { width: "50", height: "50" }, { transform: "scale3d(2)" }]],
    ["a transform without its end", ["rect", { width: "50", height: "50" }, { transform: "scale(2" }]],
    [
      "a transform with too many numbers",
      ["rect", { width: "50", height: "50" }, { transform: "rotate(1 2 3 4)" }],
    ],
    [
      "a transform with brackets in brackets",
      ["rect", { width: "5", height: "5" }, { transform: "scale((2))" }],
    ],
    [
      "a transform that overflows",
      ["rect", { width: "50", height: "50" }, { transform: "scale(1e308) scale(1e308)" }],
    ],
    ["a place that overflows", ["path", { d: "M1e300 0h50v50z" }, { transform: "scale(1e300)" }]],
    ["a broken group", ["rect", { width: "50", height: "50" }, { group: 0 }]],
  ])("%s is counted, not half read", (_, shape) => {
    const groups = [{ parent: -1, transform: "nonsense" }];
    const { pieces, leftOut } = read([small(0, 0, 100), shape], MM_ROOT, groups);
    expect(pieces).toHaveLength(1);
    expect(leftOut.unreadable).toBe(1);
  });

  it("reads every transform of the standard", () => {
    const transform = "matrix(1 0 0 1 5 5), translate(1) scale(1,1) rotate(90 5 5) skewX(0) skewY(0)";
    const shape: TestShape = ["rect", { width: "50", height: "50" }, { transform }];
    expect(sizes([shape])).toEqual([[50, 50]]);
    expect(sizes([["rect", { width: "50", height: "50" }, { transform: " none " }]])).toEqual([[50, 50]]);
  });

  it("refuses a file without a closed line", () => {
    expect(codeOf(() => read([]))).toBe("IMPORT_NO_PIECES");
    const nothing: TestShape[] = [
      ["path", { d: "none" }],
      ["path", {}],
      ["polygon", {}],
      ["rect", {}],
      ["circle", { r: "0" }],
      ["path", { d: "M5 5a0 0 0 0 1 9 9a5 5 0 0 1 0 0" }],
      ["path", { d: "M5 5h5z" }],
    ];
    expect(codeOf(() => read(nothing))).toBe("IMPORT_NO_PIECES");
  });
});

describe("limits of the worker", () => {
  it("reads 60,000 commands and refuses one more", () => {
    const d = `M0 0${"h1".repeat(IMPORT_GEOMETRY_LIMITS.commands - 3)}v9z`;
    expect(read([["path", { d }]]).pieces).toHaveLength(1);
    expect(codeOf(() => read([["path", { d: `${d}m1 1` }]]))).toBe("IMPORT_TOO_COMPLEX");
  });

  it("takes 100 closed lines and refuses one more, but small ones do not count", () => {
    const many = (count: number): TestShape[] =>
      Array.from({ length: count }, (_, i) => small((i % 30) * 20, Math.floor(i / 30) * 20));
    expect(read(many(100)).pieces).toHaveLength(100);
    expect(codeOf(() => read(many(101)))).toBe("IMPORT_TOO_COMPLEX");
    expect(read([...many(101), small(0, 500, 400)]).pieces).toHaveLength(1);
    const own = (count: number) =>
      read(many(count).map(([tag, attributes], i) => [tag, attributes, { id: `piece-${i}-stitch` }]));
    expect(own(100).isOwnFile).toBe(true);
    expect(codeOf(() => own(101))).toBe("IMPORT_TOO_COMPLEX");
  });

  it("refuses curves that swing so far that measuring them would fill the memory", () => {
    const curves = `M0 0${"C9e9 9e9-9e9 9e9 0 0".repeat(50_000)}Z`;
    expect(codeOf(() => read([["path", { d: curves }]]))).toBe("IMPORT_TOO_COMPLEX");
    expect(codeOf(() => read([["path", { d: curves }, { id: "piece-a-stitch" }]]))).toBe(
      "IMPORT_TOO_COMPLEX",
    );
  });

  it("does not call the size known when a style sheet may change it", () => {
    const file = fileOf([small(0, 0, 100)]);
    expect(readSvgDrawing(file).isSizeKnown).toBe(true);
    const styled = readSvgDrawing({ ...file, leftOut: { ...file.leftOut, styles: 1 } });
    expect(styled).toMatchObject({ isSizeKnown: false, leftOut: { styles: 1 } });
  });

  it("answers in time for the worst joins and for long blank attributes", () => {
    const start = performance.now();
    // Every end near two clusters of ends that never touch.
    const ends = Array.from({ length: 29_000 }, (_, i) => `M0 ${i % 2 ? 0 : 0.015}L100 100`).join("");
    expect(codeOf(() => read([["path", { d: ends }]]))).toBe("IMPORT_NO_PIECES");
    const blank = " ".repeat(1_000_000);
    expect(
      read([small(0, 0, 100), ["rect", { width: `${blank}x` }, { transform: `${blank},${blank}x` }]]).leftOut
        .unreadable,
    ).toBe(1);
    expect(performance.now() - start).toBeLessThan(10_000);
  });
});

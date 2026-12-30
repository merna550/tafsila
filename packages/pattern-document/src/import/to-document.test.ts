import { generatePattern } from "@tafsila/engine";
import * as fixtures from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import { toPatternResult } from "../adapter";
import { fileOf, type TestShape } from "../test-support/svg-file";
import { ImportError } from "./errors";
import { makeImportDocument, readSvgDrawing } from ".";
import { IMPORT_GEOMETRY_LIMITS } from "./limits";
import { boundsOf, flattened } from "./lines";
import type { AllowanceAnswer, ImportChoice, ImportedDrawing } from "./types";

const WITHOUT: AllowanceAnswer = { kind: "without" };
const choiceOf = (drawing: ImportedDrawing, change: Partial<ImportChoice> = {}): ImportChoice => ({
  title: "Dress",
  unitMm: drawing.unitMm,
  correction: 1,
  allowance: WITHOUT,
  pieces: drawing.pieces,
  ...change,
});
const make = (shapes: readonly TestShape[], change?: Partial<ImportChoice>) =>
  makeImportDocument(choiceOf(readSvgDrawing(fileOf(shapes)), change));
const codeOf = (run: () => unknown): string => {
  try {
    run();
  } catch (error) {
    return error instanceof ImportError ? error.code : `not an import error: ${String(error)}`;
  }
  return "none";
};
const FRONT: TestShape = ["path", { d: "M20 30H220V330H20Z" }, { name: "Front" }];
// A zigzag strip with this many nodes.
const zigzag = (nodes: number, y = 0): TestShape => {
  const top = Array.from({ length: nodes - 2 }, (_, i) => `${i / 10} ${y + (i % 2)}`).join(" ");
  return ["polygon", { points: `${top} ${nodes / 10} ${y + 50} 0 ${y + 50}` }];
};
describe("makeImportDocument", () => {
  it("makes a document at true size with our ids and a clean report", () => {
    const { document, refused } = make([FRONT, ["rect", { x: "300", y: "30", width: "50", height: "80" }]]);
    expect(refused).toEqual([]);
    expect(document).toMatchObject({
      title: "Dress",
      origin: { kind: "import", fileType: "svg", scale: 1 },
      settings: { seamAllowanceMm: { other: 15 } },
    });
    const [front, second] = document!.pieces;
    expect(front).toMatchObject({
      id: "p1",
      name: { ar: "Front", en: "Front" },
      cut: { quantity: 1 },
      placement: { x: 0, y: 0 },
      grainLine: [{ x: 100 }, { x: 100 }],
    });
    expect(front!.nodes.map((n) => n.at)).toEqual([
      { x: 0, y: 0 },
      { x: 200, y: 0 },
      { x: 200, y: 300 },
      { x: 0, y: 300 },
    ]);
    expect(front!.edges.map((e) => [e.id, e.fromNode, e.toNode])).toEqual([
      ["e0", "n0", "n1"],
      ["e1", "n1", "n2"],
      ["e2", "n2", "n3"],
      ["e3", "n3", "n0"],
    ]);
    expect(second).toMatchObject({ name: { ar: "قطعة 2", en: "Piece 2" }, placement: { x: 280, y: 0 } });
    expect(toPatternResult(document!).validation.status).toBe("pass");
  });

  it("applies the size the user corrects", () => {
    const { document } = make([FRONT], { correction: 0.75 });
    expect(document!.origin).toMatchObject({ scale: 0.75 });
    expect(document!.pieces[0]!.nodes[2]!.at).toEqual({ x: 150, y: 225 });
  });

  it("takes the inner line without an allowance and works in from the outer one with it", () => {
    const lines: TestShape[] = [FRONT, ["path", { d: "M30 40H210V320H30Z" }]];
    const width = (allowance: AllowanceAnswer): number | undefined =>
      make(lines, { allowance }).document?.pieces[0]!.nodes[1]!.at.x;
    expect(width(WITHOUT)).toBe(180);
    expect(width({ kind: "with", mm: 5 })).toBe(190);
  });

  it("gives the line of the file back as the cut line when it holds the allowance", () => {
    const shape: TestShape = ["path", { d: "M0 0H200V50C200 150 250 150 250 250V400H0Z" }];
    const { document } = make([shape], { allowance: { kind: "with", mm: 10 } });
    const [piece] = toPatternResult(document!).pieces;
    const { placement } = document!.pieces[0]!;
    expect(document!.settings.seamAllowanceMm.other).toBe(10);
    const box = boundsOf(flattened(piece!.cutPath, 0.01));
    expect([box.maxX - box.minX, box.maxY - box.minY].map(Math.round)).toEqual([250, 400]);
    expect(placement).toEqual({ x: 0, y: 0, rotationDeg: 0 });
  });

  it("refuses a piece whose allowance does not fit, and keeps the others", () => {
    const strip: TestShape = ["rect", { x: "400", y: "0", width: "100", height: "15" }];
    const { document, refused } = make([["rect", { width: "50", height: "100" }], strip], {
      allowance: { kind: "with", mm: 10 },
    });
    expect(document!.pieces).toHaveLength(1);
    expect(refused).toEqual([{ id: "o2", reason: "NO_STITCH_LINE" }]);
    const alone = make([strip], { allowance: { kind: "with", mm: 10 } });
    expect(alone.document).toBeNull();
  });

  it("refuses the narrow facing of the V-neck blouse at 1 cm", () => {
    const { pieces } = generatePattern(fixtures.vNeckBlouse, fixtures.sizeM);
    const facing = pieces.find((piece) => piece.id === "neck-facing-front")!;
    const choice = {
      title: "x",
      unitMm: 1,
      correction: 1,
      allowance: { kind: "with", mm: 10 } as const,
      pieces: [{ id: "facing", outline: facing.cutPath }],
    };
    const { document, refused } = makeImportDocument(choice);
    expect(document).toBeNull();
    expect(refused).toHaveLength(1);
  });

  it("numbers a name the file repeats, cleans names and title, and keeps `__proto__` as text", () => {
    const named = (x: number, name: string): TestShape => [
      "rect",
      { x: `${x}`, width: "50", height: "50" },
      { name },
    ];
    const { document } = make(
      [named(0, "A"), named(60, "A"), named(120, "__proto__"), named(180, "\u202Eexe\u0000")],
      {
        title: " \u202E ",
      },
    );
    expect(document!.pieces.map((p) => p.name.en)).toEqual(["A", "A 2", "__proto__", "exe"]);
    expect(document!.pieces.map((p) => p.id)).toEqual(["p1", "p2", "p3", "p4"]);
    expect(document!.title).toBe("SVG");
  });

  it("makes near points one without losing a line of many tiny steps", () => {
    const steps = Array.from({ length: 1000 }, () => "h0.05").join("");
    const { document } = make([["path", { d: `M0 0${"h0.001".repeat(1000)}${steps}V50H0Z` }]]);
    const { nodes } = document!.pieces[0]!;
    expect(
      nodes.every(
        (n, i) => i === 0 || Math.hypot(n.at.x - nodes[i - 1]!.at.x, n.at.y - nodes[i - 1]!.at.y) > 0.009,
      ),
    ).toBe(true);
    expect(Math.max(...nodes.map((n) => n.at.x))).toBeCloseTo(51, 1);
  });

  it("gives a line without corners one edge, and a line of one curve two nodes", () => {
    const [circle] = make([["circle", { cx: "50", cy: "50", r: "50" }]]).document!.pieces;
    expect(circle!.edges).toEqual([{ id: "e0", fromNode: "n0", toNode: "n0", kind: "other" }]);
    const [drop] = make([["path", { d: "M100 0C300 200 -100 200 100 0Z" }]]).document!.pieces;
    expect(drop!.nodes).toHaveLength(2);
    expect(drop!.edges).toEqual([{ id: "e0", fromNode: "n0", toNode: "n0", kind: "other" }]);
  });

  it.each<[string, Partial<ImportChoice>, string]>([
    ["no piece", { pieces: [] }, "IMPORT_NO_PIECES"],
    ["a size of 0", { correction: 0 }, "IMPORT_OUT_OF_RANGE"],
    ["no number as size", { correction: NaN }, "IMPORT_OUT_OF_RANGE"],
    ["more than 20 m", { correction: 100 }, "IMPORT_OUT_OF_RANGE"],
    ["less than 1 mm", { correction: 0.001 }, "IMPORT_OUT_OF_RANGE"],
    ["an endless size", { correction: 1e308, unitMm: 1e308 }, "IMPORT_OUT_OF_RANGE"],
    ["an allowance of 0", { allowance: { kind: "with", mm: 0 } }, "IMPORT_OUT_OF_RANGE"],
    ["an allowance of 11 cm", { allowance: { kind: "with", mm: 110 } }, "IMPORT_OUT_OF_RANGE"],
  ])("refuses %s", (_, change, code) => {
    expect(codeOf(() => make([FRONT], change))).toBe(code);
  });

  it("takes exactly the most nodes and refuses one more, in under 1 MB", () => {
    const { nodesPerPiece, nodes } = IMPORT_GEOMETRY_LIMITS;
    expect(make([zigzag(nodesPerPiece)]).document!.pieces[0]!.nodes).toHaveLength(nodesPerPiece);
    expect(codeOf(() => make([zigzag(nodesPerPiece + 1)]))).toBe("IMPORT_TOO_COMPLEX");
    const rest = nodes - nodesPerPiece;
    const { document } = make([zigzag(nodesPerPiece), zigzag(rest, 100)]);
    expect(JSON.stringify(document).length).toBeLessThan(1_000_000);
    expect(codeOf(() => make([zigzag(nodesPerPiece), zigzag(rest + 1, 100)]))).toBe("IMPORT_TOO_COMPLEX");
    const pieces = Array.from({ length: 101 }, () => readSvgDrawing(fileOf([FRONT])).pieces[0]!);
    expect(codeOf(() => make([FRONT], { pieces }))).toBe("IMPORT_TOO_COMPLEX");
  });
});

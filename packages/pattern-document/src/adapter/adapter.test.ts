/** The adapter on the hand-made square and on one real dress: settings, notches, darts, labels and bad cut lines. */
import { buildPatternScene, buildScenePiece, generatePattern, renderSvg } from "@tafsila/engine";
import { pathLength, samplePath, pointInPolygon } from "@tafsila/engine/geometry";
import { expectSvgSnapshot } from "@tafsila/engine/testing";
import {
  type DocumentPiece,
  type PatternDocument,
  type PatternResult,
  patternResultSchema,
  type Piece,
} from "@tafsila/schemas";
import { dartedBlouse, seedDress, sizeM, squareDocument } from "@tafsila/test-fixtures";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { applyCommand } from "../commands";
import { arbCommand } from "../test-support/arb-command";
import { finishPiece, fromPatternResult, toPatternResult } from ".";

const dressResult = generatePattern(seedDress, sizeM);
const dress = fromPatternResult(dressResult, { title: "Dress", versionId: "v1" });
const [square] = squareDocument.pieces as [DocumentPiece];

// The square with changed piece fields.
const squareWith = (changes: Partial<DocumentPiece>): PatternDocument => ({
  ...squareDocument,
  pieces: [{ ...square, ...changes }],
});

// Codes of the failing checks.
const failCodes = (result: PatternResult): (string | undefined)[] =>
  result.validation.checks.filter((c) => c.status === "fail").map((c) => c.code);

// Allowances of a piece by edge id.
const allowances = (piece: Piece): Record<string, number> =>
  Object.fromEntries(piece.edges.map((e) => [e.id, e.seamAllowanceMm]));

/** Random edit lists per run; set `WILD_RUNS` higher for a long search. */
const WILD_RUNS = Number(process.env["WILD_RUNS"] ?? 60);
/** One second per run, never under a minute. */
const WILD_TIMEOUT_MS = Math.max(60, WILD_RUNS) * 1000;

describe("opening an engine pattern", () => {
  it("keeps where it came from and is not detached", () => {
    expect(dress.origin).toEqual({
      kind: "engine",
      versionId: "v1",
      engineVersion: dressResult.engineVersion,
      createdFrom: dressResult.meta.createdFrom,
      detached: false,
    });
    expect(fromPatternResult(dressResult, { title: "x" }).origin).not.toHaveProperty("versionId");
  });

  it("uses the most common allowance of each kind as the setting; a tie takes the larger", () => {
    const front = dressResult.pieces.find((p) => p.id === "bodice-front")!;
    const edge = (
      id: string,
      i: number,
      kind: "side" | "hem",
      seamAllowanceMm: number,
    ): Piece["edges"][number] => ({
      id,
      fromSegment: i,
      toSegment: i,
      kind,
      seamAllowanceMm,
    });
    const edges = [
      edge("a", 0, "side", 12),
      edge("b", 1, "side", 20),
      edge("c", 2, "side", 12),
      edge("d", 3, "hem", 25),
      edge("e", 4, "hem", 40),
    ];
    const doc = fromPatternResult(
      { ...dressResult, pieces: [{ ...front, edges, notches: [] }] },
      { title: "x" },
    );
    expect(doc.settings.seamAllowanceMm).toEqual({ side: 12, hem: 40, neckline: 10, armhole: 10, other: 15 });
    expect(doc.pieces[0]!.edges.map((e) => e.seamAllowanceMm)).toEqual([
      undefined,
      20,
      undefined,
      25,
      undefined,
    ]);
  });
});

describe("a drawn document", () => {
  const result = toPatternResult(squareDocument);
  const [piece] = result.pieces as [Piece];

  it("exports as category other with placed labels and a 10 cm square", () => {
    expect(patternResultSchema.parse(result).meta).toMatchObject({ category: "other", sizeLabel: "M" });
    expect(piece.labels.map((l) => l.kind)).toEqual(["name", "cut", "size", "scale-square"]);
    expect(piece.labels[0]!.text).toEqual(square.name);
    expect(piece.labels.at(-1)!.sizeMm).toBe(100);
  });

  it("measures an edge that crosses the start node in full, with its notch", () => {
    const top = piece.edges.find((e) => e.id === "top")!;
    expect(top.toSegment).toBeGreaterThan(top.fromSegment);
    expect(pathLength(piece.stitchPath.slice(top.fromSegment, top.toSegment + 1))).toBeCloseTo(200, 9);
    expect(piece.notches.find((n) => n.id === "middle")!.atMm).toBe(150);
  });

  it("measures a notch from the end of its edge", () => {
    const side = piece.edges.find((e) => e.id === "side")!;
    const lengthMm = pathLength([piece.stitchPath[side.fromSegment]!]);
    expect(piece.notches.find((n) => n.id === "low")!.atMm).toBeCloseTo(lengthMm - 50, 9);
  });

  it("gives the same hash for the same drawing only", () => {
    expect(toPatternResult(structuredClone(squareDocument)).meta.createdFrom).toBe(result.meta.createdFrom);
    expect(toPatternResult({ ...squareDocument, title: "Other" }).meta.createdFrom).not.toBe(
      result.meta.createdFrom,
    );
  });
});

describe("allowances", () => {
  it("follow a changed setting, except an edge with its own number and a fold", () => {
    const own = applyCommand(squareDocument, {
      type: "set-edge-allowance",
      payload: { pieceId: "square", edgeId: "top", mm: 30 },
    });
    const settings = { seamAllowanceMm: { ...squareDocument.settings.seamAllowanceMm, other: 20, side: 25 } };
    const { piece } = finishPiece({ ...own, settings }, "square")!;
    expect(allowances(piece)).toEqual({ side: 25, hem: 30, fold: 0, top: 30 });
    expect(Math.min(...samplePath(piece.cutPath).map((p) => p.y))).toBeCloseTo(-30, 6);
  });

  it("finishes nothing for an unknown piece", () => {
    expect(finishPiece(squareDocument, "x")).toBeNull();
  });
});

describe("a cut line the engine cannot make", () => {
  // A bay 10 mm wide in the right side, with an end of about 5 mm radius; 30 mm of allowance cannot follow it.
  const bay: Record<string, Partial<DocumentPiece["nodes"][number]>> = {
    "top-right": { at: { x: 200, y: 145 }, out: { x: 100, y: 145 } },
    "bottom-right": { at: { x: 200, y: 155 }, in: { x: 100, y: 155 } },
  };
  const nodes = square.nodes.map((n) => ({ ...n, ...bay[n.id] }));
  const settings = { seamAllowanceMm: { side: 30, neckline: 30, armhole: 30, hem: 30, other: 30 } };

  it("is a failed check and the piece keeps its stitch line", () => {
    const tight: PatternDocument = { ...squareWith({ nodes }), settings };
    const finished = finishPiece(tight, "square")!;
    expect(finished.cutLine).toBe("failed");
    expect(finished.piece.cutPath).toEqual(finished.piece.stitchPath);
    expect(allowances(finished.piece)).toEqual({ side: 30, hem: 30, fold: 0, top: 30 });
    expect(failCodes(toPatternResult(tight))).toContain("STRUCT_MISSING_SA");
  });

  it("is reported too when the only named edge is a fold", () => {
    const edges = square.edges.filter((e) => e.kind === "fold");
    const unnamed: PatternDocument = { ...squareWith({ nodes, edges, notches: [] }), settings };
    expect(finishPiece(unnamed, "square")!.cutLine).toBe("failed");
    expect(failCodes(toPatternResult(unnamed))).toEqual(["STRUCT_MISSING_SA"]);
  });
});

describe("marks that no longer fit", () => {
  it("reports a notch past the end of a shorter edge and keeps it on the edge", () => {
    const short = applyCommand(
      {
        ...squareDocument,
        pieces: [{ ...square, notches: [{ id: "far", edgeId: "hem", from: "end", atMm: 150 }] }],
      },
      { type: "move-node", payload: { pieceId: "square", nodeId: "bottom-left", to: { x: 100, y: 300 } } },
    );
    const result = toPatternResult(short);
    expect(failCodes(result)).toContain("NOTCH_OFF_EDGE");
    expect(result.validation.checks.find((c) => c.code === "NOTCH_OFF_EDGE")).toMatchObject({
      id: "FR-VAL-04",
      measuredMm: 100,
      refs: ["square/hem#far"],
    });
    expect(result.pieces[0]!.notches[0]!.atMm).toBe(0);
  });

  it("reports darts that left their edge or the piece", () => {
    const doc = fromPatternResult(generatePattern(dartedBlouse, sizeM), { title: "Blouse" });
    const piece = doc.pieces.find((p) => p.darts.length > 0)!;
    const [dart] = piece.darts;
    const change = (darts: DocumentPiece["darts"]): PatternDocument => ({
      ...doc,
      pieces: [{ ...piece, darts }],
    });
    const far = { x: 5000, y: 5000 };
    expect(failCodes(toPatternResult(change([{ ...dart!, legs: [far, dart!.legs[1]] }])))).toContain(
      "DART_OFF_EDGE",
    );
    expect(failCodes(toPatternResult(change([{ ...dart!, edgeId: "gone" }])))).toContain("DART_OFF_EDGE");
    expect(failCodes(toPatternResult(change([{ ...dart!, apex: far }])))).toContain("DART_APEX_OUTSIDE");
    expect(failCodes(toPatternResult(change([{ ...dart!, edgeId: "interior", apex: far }])))).toContain(
      "DART_APEX_OUTSIDE",
    );
  });
});

describe("labels", () => {
  const piece = dress.pieces.find((p) => p.id === "bodice-front")!;
  const front = (result: PatternResult): PatternResult => ({
    ...result,
    pieces: result.pieces.filter((p) => p.id === piece.id),
  });
  const node = piece.nodes.find((n) => piece.edges.some((e) => e.kind === "side" && e.toNode === n.id))!;
  const moved = applyCommand(dress, {
    type: "move-node",
    payload: { pieceId: piece.id, nodeId: node.id, to: { x: node.at.x + 20, y: node.at.y } },
  });

  it("stay where they are until the drawing changes", () => {
    expect(toPatternResult(dress).pieces.map((p) => p.labels)).toEqual(
      dressResult.pieces.map((p) => p.labels),
    );
  });

  it("are placed again inside the piece after an edit and keep a client name", () => {
    const client = { ar: "المقاس M - منى", en: "Size M - Mona" };
    const named: PatternDocument = {
      ...moved,
      pieces: moved.pieces.map((p) => ({
        ...p,
        labels: p.labels.map((l) => (l.kind === "size" ? { ...l, text: client, at: { x: 0, y: 0 } } : l)),
      })),
    };
    const [edited] = front(toPatternResult(named)).pieces as [Piece];
    const size = edited.labels.find((l) => l.kind === "size")!;
    expect(size.text).toEqual(client);
    expect(pointInPolygon(size.at, samplePath(edited.stitchPath))).toBe(true);
  });

  it("draws the front of the dress before one node moves 20 mm", async () => {
    await expectSvgSnapshot(front(toPatternResult(dress)));
  });

  it("draws the front of the dress after one node moved 20 mm", async () => {
    await expectSvgSnapshot(front(toPatternResult(moved)));
  });
});

describe("any edit", () => {
  const wild = fc.oneof(
    { arbitrary: fc.integer({ min: -500, max: 1500 }), weight: 6 },
    { arbitrary: fc.constantFrom(-20_000, 20_000, 0), weight: 1 },
  );

  it(
    "still gives a pattern the exports can read, after 1 to 20 wild commands",
    () => {
      const start: PatternDocument = { ...dress, pieces: [...dress.pieces.slice(0, 2), square] };
      fc.assert(
        fc.property(fc.array(arbCommand(start, wild), { minLength: 1, maxLength: 20 }), (commands) => {
          const parsed = patternResultSchema.safeParse(toPatternResult(commands.reduce(applyCommand, start)));
          // The engine's own cut lines can have a rounding gap just above the 0.01 mm of the schema (decision 548, 10).
          const issues = parsed.error?.issues.filter((i) => i.path[2] !== "cutPath") ?? [];
          expect(issues).toEqual([]);
        }),
        { numRuns: WILD_RUNS },
      );
    },
    WILD_TIMEOUT_MS,
  );

  it(
    "still draws every piece on screen and on paper: closed lines and finite numbers only",
    () => {
      const start: PatternDocument = { ...dress, pieces: [...dress.pieces.slice(0, 2), square] };
      fc.assert(
        fc.property(fc.array(arbCommand(start, wild), { minLength: 1, maxLength: 20 }), (commands) => {
          const doc = commands.reduce(applyCommand, start);
          const result = toPatternResult(doc);
          expect(buildPatternScene(result).pieces).toHaveLength(result.pieces.length);
          expect(renderSvg(result)).not.toMatch(/NaN|Infinity/);
          for (const { id } of doc.pieces) {
            const { cutD, stitchD, grainD, bboxMm, areaMm2 } = buildScenePiece(finishPiece(doc, id)!.piece);
            expect(cutD).toMatch(/^M.*Z$/);
            expect(stitchD).toMatch(/^M.*Z$/);
            expect(`${cutD}${stitchD}${grainD}`).not.toMatch(/NaN|Infinity/);
            expect([bboxMm.widthMm, bboxMm.heightMm, areaMm2].every(Number.isFinite)).toBe(true);
          }
        }),
        { numRuns: WILD_RUNS },
      );
    },
    WILD_TIMEOUT_MS,
  );

  it("keeps the outline when a node is inserted anywhere", () => {
    fc.assert(
      fc.property(
        fc.nat(piecesNodes(dress).length - 1),
        fc.double({ min: 0.001, max: 0.999, noNaN: true }),
        (index, t) => {
          const { pieceId, nodeId } = piecesNodes(dress)[index]!;
          const next = applyCommand(dress, {
            type: "insert-node",
            payload: { pieceId, afterNodeId: nodeId, t, newId: "new" },
          });
          const before = finishPiece(dress, pieceId)!.piece;
          const after = finishPiece(next, pieceId)!.piece;
          expect(after.stitchPath).toHaveLength(before.stitchPath.length + 1);
          expect(Math.abs(pathLength(after.stitchPath) - pathLength(before.stitchPath))).toBeLessThanOrEqual(
            0.01,
          );
          after.edges.forEach((edge, i) => {
            const original = before.edges[i]!;
            const length = (p: Piece, e: Piece["edges"][number]): number =>
              pathLength(p.stitchPath.slice(e.fromSegment, e.toSegment + 1));
            expect(Math.abs(length(after, edge) - length(before, original))).toBeLessThanOrEqual(0.01);
          });
          expect(after.notches).toEqual(before.notches);
        },
      ),
      { numRuns: 60 },
    );
  });
});

/**
 * Every node of a document with its piece.
 *
 * @param doc - The document.
 * @returns The pairs.
 */
function piecesNodes(doc: PatternDocument): { pieceId: string; nodeId: string }[] {
  return doc.pieces.flatMap((p) => p.nodes.map((n) => ({ pieceId: p.id, nodeId: n.id })));
}

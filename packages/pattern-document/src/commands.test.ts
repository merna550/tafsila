/** Commands and history as properties, and the errors of a bad document. */
import { generatePattern } from "@tafsila/engine";
import { patternDocumentSchema, type PatternDocument } from "@tafsila/schemas";
import { seedDress, sizeM } from "@tafsila/test-fixtures";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fromPatternResult } from "./adapter";
import { createHistory, execute, redo, undo, type EditorCommand } from "./commands";
import { openPatternDocument } from "./migrate";

const start = fromPatternResult(generatePattern(seedDress, sizeM), "dress");

/** Any command on a real node or edge of the start document. */
const arbCommand: fc.Arbitrary<EditorCommand> = fc
  .record({
    kind: fc.constantFrom(
      "move-node",
      "move-handle",
      "insert-node",
      "remove-node",
      "set-node-type",
      "set-edge-allowance",
    ),
    piece: fc.nat(start.pieces.length - 1),
    index: fc.nat(100),
    x: fc.integer({ min: -500, max: 900 }),
    y: fc.integer({ min: -500, max: 1500 }),
    t: fc.double({ min: 0.05, max: 0.95, noNaN: true }),
    id: fc.uuid(),
    side: fc.constantFrom("in" as const, "out" as const),
    nodeType: fc.constantFrom("corner" as const, "smooth" as const, "symmetric" as const),
  })
  .map((r): EditorCommand => {
    const piece = start.pieces[r.piece]!;
    const nodeId = piece.nodes[r.index % piece.nodes.length]!.id;
    const pieceId = piece.id;
    const to = { x: r.x, y: r.y };
    if (r.kind === "move-node") return { type: r.kind, payload: { pieceId, nodeId, to } };
    if (r.kind === "move-handle") return { type: r.kind, payload: { pieceId, nodeId, side: r.side, to } };
    if (r.kind === "insert-node")
      return { type: r.kind, payload: { pieceId, afterNodeId: nodeId, t: r.t, newId: r.id } };
    if (r.kind === "remove-node") return { type: r.kind, payload: { pieceId, nodeId } };
    if (r.kind === "set-node-type")
      return { type: r.kind, payload: { pieceId, nodeId, nodeType: r.nodeType } };
    const edge = piece.edges[r.index % piece.edges.length]!;
    return { type: "set-edge-allowance", payload: { pieceId, edgeId: edge.id, mm: r.index % 40 } };
  });

describe("history", () => {
  it("undoes and redoes any 50 commands exactly, and every state is valid", () => {
    fc.assert(
      fc.property(fc.array(arbCommand, { minLength: 50, maxLength: 50 }), (commands) => {
        let h = createHistory(start);
        for (const c of commands) {
          h = execute(h, c);
          expect(patternDocumentSchema.safeParse(h.present).success).toBe(true);
        }
        const end = h.present;
        const steps = h.past.length;
        for (let i = 0; i < steps; i += 1) h = undo(h);
        expect(h.present).toBe(start);
        for (let i = 0; i < steps; i += 1) h = redo(h);
        expect(h.present).toBe(end);
      }),
      { numRuns: 60 },
    );
  });

  it("detaches an engine document at its first geometry edit only", () => {
    const piece = start.pieces[0]!;
    const allowance = execute(createHistory(start), {
      type: "set-edge-allowance",
      payload: { pieceId: piece.id, edgeId: piece.edges[0]!.id, mm: 33 },
    });
    expect(allowance.present.origin).toMatchObject({ detached: false });
    const moved = execute(allowance, {
      type: "move-node",
      payload: { pieceId: piece.id, nodeId: "n0", to: { x: 1, y: 1 } },
    });
    expect(moved.present.origin).toMatchObject({ detached: true });
  });
});

describe("openPatternDocument", () => {
  const broken = (change: (d: PatternDocument) => unknown): unknown => change(structuredClone(start));
  it("opens a stored document", () =>
    expect(openPatternDocument(JSON.parse(JSON.stringify(start)))).toEqual(start));
  it.each([
    ["a newer version", broken((d) => ({ ...d, schemaVersion: 2 })), "DOCUMENT_TOO_NEW"],
    ["an unknown old version", broken((d) => ({ ...d, schemaVersion: 0 })), "DOCUMENT_VERSION_UNKNOWN"],
    ["no version", {}, "DOCUMENT_VERSION_UNKNOWN"],
    [
      "an edge naming a missing node",
      broken((d) => {
        d.pieces[0]!.edges[0]!.toNode = "gone";
        return d;
      }),
      "DOCUMENT_INVALID",
    ],
    [
      "an outline with one node",
      broken((d) => {
        d.pieces[0]!.nodes.length = 1;
        return d;
      }),
      "DOCUMENT_INVALID",
    ],
  ])("refuses %s", (_name, raw, code) => {
    expect(() => openPatternDocument(raw)).toThrow(expect.objectContaining({ code }));
  });
});

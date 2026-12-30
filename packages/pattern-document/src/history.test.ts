/** Undo and redo as properties: any list of commands can be taken back and done again exactly. */
import { generatePattern } from "@tafsila/engine";
import { patternDocumentSchema } from "@tafsila/schemas";
import { seedDress, sizeM, squareDocument } from "@tafsila/test-fixtures";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { fromPatternResult } from "./adapter";
import { createHistory, execute, HISTORY_LIMIT, redo, undo } from "./history";
import { arbCommand, arbDrawingCommand } from "./test-support/arb-command";

const dress = fromPatternResult(generatePattern(seedDress, sizeM), { title: "dress" });
const piece = squareDocument.pieces[0]!;

/**
 * A move of one node of the square.
 *
 * @param x - New x, in mm.
 * @returns The command.
 */
function moveTo(x: number): Parameters<typeof execute>[1] {
  return { type: "move-node", payload: { pieceId: piece.id, nodeId: "top-middle", to: { x, y: 0 } } };
}

describe("history", () => {
  it("undoes and redoes any 50 commands exactly, and every state between is a valid document", () => {
    fc.assert(
      fc.property(
        fc.array(arbCommand(dress, fc.integer({ min: -500, max: 1500 })), { minLength: 50, maxLength: 50 }),
        (commands) => {
          let history = createHistory(dress);
          for (const command of commands) {
            history = execute(history, command);
            expect(patternDocumentSchema.safeParse(history.present).success).toBe(true);
          }
          const last = history.present;
          const steps = history.past.length;
          for (let i = 0; i < steps; i += 1) history = undo(history);
          expect(history.present).toBe(dress);
          for (let i = 0; i < steps; i += 1) history = redo(history);
          expect(history.present).toBe(last);
          expect(history.future).toEqual([]);
        },
      ),
      { numRuns: 40 },
    );
  });

  it("does the same for 500 lists with lines, guides, layers and whole pieces", () => {
    const coordinate = fc.integer({ min: -500, max: 1500 });
    const any = fc.oneof(arbCommand(squareDocument, coordinate), {
      arbitrary: arbDrawingCommand(squareDocument, coordinate),
      weight: 3,
    });
    const before = structuredClone(squareDocument);
    fc.assert(
      fc.property(fc.array(any, { minLength: 20, maxLength: 20 }), (commands) => {
        const history = commands.reduce((current, command) => {
          const next = execute(current, command);
          if (next !== current) {
            expect(patternDocumentSchema.safeParse(next.present).error?.issues).toBeUndefined();
          }
          return next;
        }, createHistory(squareDocument));
        const start = history.past.reduce((current) => undo(current), history);
        expect(start.present).toBe(squareDocument);
        expect(start.future.reduce((current) => redo(current), start).present).toBe(history.present);
      }),
      { numRuns: 500 },
    );
    expect(squareDocument).toEqual(before);
  });

  it("keeps the last 200 steps", () => {
    let history = createHistory(squareDocument);
    for (let i = 1; i <= HISTORY_LIMIT + 1; i += 1) history = execute(history, moveTo(100 + i / 10));
    expect(history.past).toHaveLength(200);
    for (let i = 0; i < HISTORY_LIMIT + 1; i += 1) history = undo(history);
    expect(history.present.pieces[0]!.nodes[0]!.at.x).toBeCloseTo(100.1, 9);
  });

  it("drops the steps to redo when a new command runs", () => {
    const moved = execute(createHistory(squareDocument), moveTo(110));
    const other = execute(undo(moved), moveTo(120));
    expect(other.future).toEqual([]);
    expect(redo(other)).toBe(other);
  });

  it("records nothing for a command that changes nothing, and has nothing to undo at the start", () => {
    const history = createHistory(squareDocument);
    expect(execute(history, moveTo(100))).toBe(history);
    expect(undo(history)).toBe(history);
  });
});

import type { ImportedDrawing, PieceOutline } from "@tafsila/pattern-document";
import { describe, expect, it } from "vitest";
import {
  choiceOf,
  correctionOf,
  firstAnswers,
  largestPiece,
  openQuestion,
  unitOf,
  withChange,
  withPiece,
  withRefused,
} from "./import-state";

/**
 * A square piece.
 *
 * @param id - Its id.
 * @param side - Its side, mm.
 * @param isPageFrame - Whether it is the frame of the page.
 * @returns The piece.
 */
const piece = (id: string, side: number, isPageFrame = false): PieceOutline => ({
  id,
  outline: [],
  widthMm: side,
  heightMm: side,
  isPageFrame,
});
const DRAWING: ImportedDrawing = {
  unitMm: 1,
  isSizeKnown: true,
  isOwnFile: false,
  pieces: [piece("frame", 900, true), piece("small", 100), piece("large", 523.4)],
  leftOut: { lines: 0, texts: 0, images: 0, copies: 0, styles: 0, unreadable: 0 },
};
const first = firstAnswers(DRAWING);

describe("the first answers", () => {
  it("take every piece but the page frame and choose no line", () => {
    expect([...first.chosen]).toEqual(["small", "large"]);
    expect(first.line).toBeNull();
    expect(largestPiece(DRAWING).id).toBe("large");
    expect(openQuestion(DRAWING, first)).toBe("line");
    expect(choiceOf("a", DRAWING, first)).toBeNull();
  });

  it("choose nothing when the file has only a frame", () => {
    const drawing = { ...DRAWING, pieces: [piece("frame", 900, true)] };
    expect(openQuestion(drawing, firstAnswers(drawing))).toBe("pieces");
  });
});

describe("the size", () => {
  it("is exactly the one of the file until another width is typed", () => {
    expect(first.widthCm).toBe("52.3");
    expect(correctionOf(DRAWING, "52.3")).toBe(1);
    expect(correctionOf(DRAWING, "104.7")).toBeCloseTo(1047 / 523.4, 9);
    for (const text of ["", "abc", "0", "2001", "-5"]) expect(correctionOf(DRAWING, text)).toBeNull();
  });

  it("must be confirmed when the file leaves it open, and again after a change", () => {
    const drawing = { ...DRAWING, isSizeKnown: false };
    const answered = withChange(first, { line: "without" });
    expect(openQuestion(drawing, answered)).toBe("check");
    const checked = { ...answered, isChecked: true };
    expect(openQuestion(drawing, checked)).toBeNull();
    expect(openQuestion(drawing, withChange(checked, { line: "with" }))).toBeNull();
    expect(openQuestion(drawing, withChange(checked, { widthCm: "60" }))).toBe("check");
  });
});

describe("the choice", () => {
  it("carries the line she named, with its allowance", () => {
    const without = choiceOf("skirt.svg", DRAWING, withChange(first, { line: "without" }))!;
    expect(without).toMatchObject({ title: "skirt.svg", correction: 1, allowance: { kind: "without" } });
    expect(without.pieces.map(({ id }) => id)).toEqual(["small", "large"]);
    const cut = withChange(first, { line: "with", allowanceCm: "1.5" });
    expect(choiceOf("a", DRAWING, cut)!.allowance).toEqual({ kind: "with", mm: 15 });
    expect(openQuestion(DRAWING, withChange(cut, { allowanceCm: "0" }))).toBe("allowance");
  });

  it("does not ask our own files, whose stitch line is marked", () => {
    const own = { ...DRAWING, isOwnFile: true };
    expect(openQuestion(own, first)).toBeNull();
    expect(choiceOf("a", own, { ...first, line: "with" })!.allowance).toEqual({ kind: "without" });
  });
});

describe("pieces that cannot be made", () => {
  const answered = withChange(first, { line: "with" });
  const refused = withRefused(answered, [{ id: "small", reason: "CUT_LINE_MOVED" }]);

  it("are taken out with their reason, and come back with another allowance", () => {
    expect([...refused.chosen]).toEqual(["large"]);
    expect(refused.refused).toHaveLength(1);
    const again = withChange(refused, { allowanceCm: "0.5" });
    expect([...again.chosen].sort((a, b) => a.localeCompare(b))).toEqual(["large", "small"]);
    expect(again.refused).toEqual([]);
  });

  it("can be chosen again one by one", () => {
    expect(withPiece(refused, "small", true)).toMatchObject({ refused: [] });
    expect([...withPiece(refused, "large", false).chosen]).toEqual([]);
  });
});

describe("the unit shown", () => {
  it.each([
    [{ width: "21cm" }, "cm"],
    [{ width: "210 MM" }, "mm"],
    [{ height: "3in" }, "in"],
    [{ width: "100" }, undefined],
    [{ width: "100px" }, undefined],
    [{}, undefined],
  ])("of %j is %s", (root, unit) => {
    expect(unitOf(root)).toBe(unit);
  });
});

import { describe, expect, it } from "vitest";
import { parseCm } from "./cm-input";

describe("parseCm", () => {
  it("reads both kinds of digits and both decimal signs", () => {
    expect(parseCm("12.5")).toBeCloseTo(125, 9);
    expect(parseCm(" -3,25 ")).toBeCloseTo(-32.5, 9);
    expect(parseCm("١٢٫٥")).toBeCloseTo(125, 9);
  });

  it("refuses what is not a number", () => {
    for (const text of ["", "abc", "1.2.3", "--1", "1e3", "9".repeat(20)]) expect(parseCm(text)).toBeNull();
  });
});

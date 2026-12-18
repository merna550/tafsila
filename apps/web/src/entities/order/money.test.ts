/** Tests of the pound/piastre input helpers. */
import { describe, expect, it } from "vitest";
import { parsePiastres, piastresToInput } from "./money";

describe("parsePiastres", () => {
  it("reads pounds with Latin digits, a comma or Arabic digits", () => {
    expect(parsePiastres("1250")).toBe(125000);
    expect(parsePiastres("12,5")).toBe(1250);
    expect(parsePiastres("٣٠٠٫٥")).toBe(30050);
  });

  it("treats empty as zero and rejects text, negatives and 3 decimals", () => {
    expect(parsePiastres("  ")).toBe(0);
    expect(parsePiastres("abc")).toBeNull();
    expect(parsePiastres("-5")).toBeNull();
    expect(parsePiastres("1.234")).toBeNull();
  });

  it("round-trips through piastresToInput", () => {
    expect(parsePiastres(piastresToInput(125050))).toBe(125050);
  });
});

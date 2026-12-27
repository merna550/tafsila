import { describe, expect, it } from "vitest";
import { stockItemLabel } from "./stock-label";

describe("stockItemLabel", () => {
  it("is the name alone without a colour", () => {
    expect(stockItemLabel({ name: "Satin", colour: null })).toBe("Satin");
    expect(stockItemLabel({ name: "Satin" })).toBe("Satin");
  });

  it("joins the name and the colour with a middle dot", () => {
    expect(stockItemLabel({ name: "Satin", colour: "Navy" })).toBe("Satin · Navy");
  });

  it("fits the 200 character fabric note at the longest name and colour", () => {
    const label = stockItemLabel({ name: "n".repeat(120), colour: "c".repeat(60) });
    expect(label.length).toBeLessThanOrEqual(200);
  });
});

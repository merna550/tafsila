import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isLowStock, parseScaledNumber, stockDisplayQuantity } from "./stock-quantity";

describe("stockDisplayQuantity", () => {
  it("shows cloth in metres and pieces as they are", () => {
    expect(stockDisplayQuantity("cm", 140)).toBeCloseTo(1.4, 5);
    expect(stockDisplayQuantity("piece", 4)).toBe(4);
  });
});

describe("parseScaledNumber", () => {
  it("reads metres into centimetres, with eastern digits and the Arabic mark", () => {
    expect(parseScaledNumber("1.4", 2)).toBe(140);
    expect(parseScaledNumber("١٫٤", 2)).toBe(140);
    expect(parseScaledNumber("12", 2)).toBe(1200);
  });
  it("reads whole pieces and refuses decimals there", () => {
    expect(parseScaledNumber("4", 0)).toBe(4);
    expect(parseScaledNumber("1.5", 0)).toBeNull();
  });
  it("refuses empty, negative, text and too many decimals", () => {
    for (const bad of ["", " ", "-1", "abc", "1.234", "1..2"]) expect(parseScaledNumber(bad, 2)).toBeNull();
  });
  it("round-trips: centimetres shown as metres parse back to the same centimetres (property)", () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 10_000_000 }), (cm) => {
        const metres = stockDisplayQuantity("cm", cm).toFixed(2);
        expect(parseScaledNumber(metres, 2)).toBe(cm);
      }),
    );
  });
});

describe("isLowStock", () => {
  it("is low at or below the level, never without one", () => {
    expect(isLowStock({ quantity: 500, lowAt: 500 })).toBe(true);
    expect(isLowStock({ quantity: 501, lowAt: 500 })).toBe(false);
    expect(isLowStock({ quantity: 0, lowAt: null })).toBe(false);
  });
});

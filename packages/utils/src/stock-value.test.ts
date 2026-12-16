import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { stockItemValuePiastres, stockValuePiastres, type StockValueInput } from "./stock-value";

describe("stockItemValuePiastres", () => {
  it("prices cloth per metre from centimetres", () => {
    expect(stockItemValuePiastres({ unit: "cm", quantity: 250, costPiastres: 12000 })).toBe(30000);
  });
  it("rounds half up to a whole piastre", () => {
    expect(stockItemValuePiastres({ unit: "cm", quantity: 1, costPiastres: 50 })).toBe(1);
    expect(stockItemValuePiastres({ unit: "cm", quantity: 1, costPiastres: 49 })).toBe(0);
  });
  it("prices pieces one by one", () => {
    expect(stockItemValuePiastres({ unit: "piece", quantity: 12, costPiastres: 500 })).toBe(6000);
  });
  it("is worth 0 without a cost", () => {
    expect(stockItemValuePiastres({ unit: "cm", quantity: 900, costPiastres: null })).toBe(0);
  });
});

describe("stockValuePiastres (property)", () => {
  const item = fc.record({
    unit: fc.constantFrom<"cm" | "piece">("cm", "piece"),
    quantity: fc.integer({ min: 0, max: 100_000 }),
    costPiastres: fc.option(fc.integer({ min: 0, max: 1_000_000 }), { nil: null }),
  });
  it("is never negative and is the sum of the item values", () => {
    fc.assert(
      fc.property(fc.array(item, { maxLength: 20 }), (items: StockValueInput[]) => {
        const total = stockValuePiastres(items);
        expect(total).toBeGreaterThanOrEqual(0);
        expect(total).toBe(items.reduce((sum, one) => sum + stockItemValuePiastres(one), 0));
      }),
    );
  });
});

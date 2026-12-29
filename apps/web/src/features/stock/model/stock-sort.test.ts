import { describe, expect, it } from "vitest";
import { remainingSortValue } from "./stock-sort";

describe("remainingSortValue", () => {
  it("orders by quantity within one unit", () => {
    expect(remainingSortValue({ unit: "cm", quantity: 140 })).toBeLessThan(
      remainingSortValue({ unit: "cm", quantity: 900 }),
    );
  });
  it("keeps pieces after metres, whatever the quantities", () => {
    expect(remainingSortValue({ unit: "piece", quantity: 1 })).toBeGreaterThan(
      remainingSortValue({ unit: "cm", quantity: 500_000 }),
    );
  });
});

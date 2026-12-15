import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { gradeChart } from "./size-grading";

const ORDER = ["S", "M", "L", "XL", "XXL"];
const chart = {
  S: { unit: "mm", bust: 900, waist: 700 },
  M: { unit: "mm", bust: 960, waist: 760 },
  L: { unit: "mm", bust: 990, waist: 800 },
  XL: { unit: "mm", bust: 1, waist: 1 },
  XXL: { unit: "mm", bust: 1, waist: 1 },
};

describe("gradeChart", () => {
  it("adds one step per place from the base and keeps the other fields", () => {
    const graded = gradeChart({
      sizes: chart,
      sizeOrder: ORDER,
      baseSize: "M",
      edited: {},
      steps: { bust: 40 },
    });
    expect([graded.S?.bust, graded.M?.bust, graded.L?.bust, graded.XL?.bust, graded.XXL?.bust]).toEqual([
      920, 960, 1000, 1040, 1080,
    ]);
    expect(graded.S?.waist).toBe(700);
    expect(graded.S?.unit).toBe("mm");
  });

  it("keeps edited cells and does not change its input", () => {
    const graded = gradeChart({
      sizes: chart,
      sizeOrder: ORDER,
      baseSize: "M",
      edited: { L: ["bust"] },
      steps: { bust: 40, waist: 30 },
    });
    expect(graded.L?.bust).toBe(990);
    expect(graded.L?.waist).toBe(790);
    expect(chart.S.bust).toBe(900);
  });

  it("works with a base in the middle and a negative step", () => {
    const graded = gradeChart({
      sizes: chart,
      sizeOrder: ORDER,
      baseSize: "XL",
      edited: {},
      steps: { bust: -20 },
    });
    expect(graded.S?.bust).toBe(61);
    expect(graded.XL?.bust).toBe(1);
  });
});

describe("gradeChart properties", () => {
  const input = fc.record({
    count: fc.integer({ min: 1, max: 30 }),
    base: fc.nat(),
    step: fc.integer({ min: -100, max: 100 }),
    editedAt: fc.nat(),
  });

  /**
   * Builds a chart of `count` sizes whose bust is 1000 + 3 * place.
   *
   * @param count - Number of sizes.
   * @returns The order and the sizes.
   */
  const build = (count: number) => {
    const order = Array.from({ length: count }, (_, i) => `s${i}`);
    return { order, sizes: Object.fromEntries(order.map((s, i) => [s, { unit: "mm", bust: 1000 + 3 * i }])) };
  };

  it("keeps the base row and edited cells, and grows with a positive step", () => {
    fc.assert(
      fc.property(input, ({ count, base, step, editedAt }) => {
        const { order, sizes } = build(count);
        const baseSize = order[base % count] as string;
        const editedSize = order[editedAt % count] as string;
        const graded = gradeChart({
          sizes,
          sizeOrder: order,
          baseSize,
          edited: { [editedSize]: ["bust"] },
          steps: { bust: step },
        });
        expect(graded[baseSize]).toEqual(sizes[baseSize]);
        expect(graded[editedSize]).toEqual(sizes[editedSize]);
        if (step > 0) {
          const free = order.filter((s) => s !== editedSize || s === baseSize);
          const values = free.map((s) => (graded[s] as { bust: number }).bust);
          values.slice(1).forEach((value, i) => expect(value).toBeGreaterThan(values[i] as number));
        }
      }),
    );
  });
});

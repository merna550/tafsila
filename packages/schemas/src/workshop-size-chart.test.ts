import { describe, expect, it } from "vitest";
import {
  createSizeChartInputSchema,
  gradeSizeChartInputSchema,
  updateWorkshopSizeChartInputSchema,
} from "./workshop-size-chart";

describe("createSizeChartInputSchema", () => {
  it("accepts the three sources", () => {
    const base = { name: " Chart ", labelling: "numbers" } as const;
    expect(createSizeChartInputSchema.parse({ ...base, from: { kind: "standard" } }).name).toBe("Chart");
    expect(
      createSizeChartInputSchema.safeParse({
        ...base,
        from: { kind: "copy", chartId: "00000000-0000-4000-8000-0000000000d1" },
      }).success,
    ).toBe(true);
    expect(createSizeChartInputSchema.safeParse({ ...base, from: { kind: "csv", csv: "a" } }).success).toBe(
      true,
    );
  });

  it("refuses an unknown source, an empty name and a file over 64 KB", () => {
    expect(
      createSizeChartInputSchema.safeParse({ name: "x", labelling: "letters", from: { kind: "x" } }).success,
    ).toBe(false);
    expect(
      createSizeChartInputSchema.safeParse({ name: " ", labelling: "letters", from: { kind: "standard" } })
        .success,
    ).toBe(false);
    const big = { kind: "csv", csv: "a".repeat(70_000) };
    expect(createSizeChartInputSchema.safeParse({ name: "x", labelling: "letters", from: big }).success).toBe(
      false,
    );
  });
});

describe("gradeSizeChartInputSchema", () => {
  it("needs a step inside -100..100 mm of a known measurement", () => {
    expect(gradeSizeChartInputSchema.safeParse({ steps: { bust: 40 }, apply: false }).success).toBe(true);
    expect(gradeSizeChartInputSchema.safeParse({ steps: {}, apply: false }).success).toBe(false);
    expect(gradeSizeChartInputSchema.safeParse({ steps: { bust: 101 }, apply: false }).success).toBe(false);
    expect(gradeSizeChartInputSchema.safeParse({ steps: { shoe: 1 }, apply: false }).success).toBe(false);
  });
});

describe("updateWorkshopSizeChartInputSchema", () => {
  it("refuses repeated size labels", () => {
    const result = updateWorkshopSizeChartInputSchema.safeParse({
      name: "x",
      labelling: "letters",
      baseSize: "S",
      sizeOrder: ["S", "S"],
      sizes: {},
    });
    expect(result.success).toBe(false);
  });
});

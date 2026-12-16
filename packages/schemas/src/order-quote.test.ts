import { describe, expect, it } from "vitest";
import { createPriceTemplateInputSchema, saveOrderQuoteInputSchema } from "./order-quote";

const line = { kind: "main_fabric", quantityMilli: 2500, unitPiastres: 12000 };

describe("saveOrderQuoteInputSchema", () => {
  it("accepts lines, a margin and defaults the rounding to none", () => {
    const parsed = saveOrderQuoteInputSchema.parse({ lines: [line], marginPercent: 80 });
    expect(parsed.rounding).toBe("none");
  });
  it("refuses a margin above 500, a fractional quantity and an entered overhead line", () => {
    expect(saveOrderQuoteInputSchema.safeParse({ lines: [], marginPercent: 501 }).success).toBe(false);
    expect(
      saveOrderQuoteInputSchema.safeParse({ lines: [{ ...line, quantityMilli: 1.5 }], marginPercent: 1 })
        .success,
    ).toBe(false);
    expect(
      saveOrderQuoteInputSchema.safeParse({ lines: [{ ...line, kind: "overhead" }], marginPercent: 1 })
        .success,
    ).toBe(false);
  });
  it("allows a labour line without a unit cost", () => {
    expect(
      saveOrderQuoteInputSchema.safeParse({
        lines: [{ kind: "labour", quantityMilli: 1000, unitPiastres: null }],
        marginPercent: 0,
      }).success,
    ).toBe(true);
  });
});

describe("createPriceTemplateInputSchema", () => {
  it("needs a name", () => {
    expect(createPriceTemplateInputSchema.safeParse({ name: "", lines: [], marginPercent: 10 }).success).toBe(
      false,
    );
    expect(
      createPriceTemplateInputSchema.safeParse({ name: "Abaya", lines: [line], marginPercent: 10 }).success,
    ).toBe(true);
  });
});

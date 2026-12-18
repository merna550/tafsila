import type { OrderQuote } from "@tafsila/schemas";
import { priceQuote } from "@tafsila/utils";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  clampMargin,
  draftFromQuote,
  emptyLine,
  parseQuantityMilli,
  priceDraft,
  toLineInputs,
  toSaveInput,
  type DraftLine,
  type PricingDraft,
} from "./pricing-draft";

const QUOTE: OrderQuote = {
  orderId: "00000000-0000-4000-8000-0000000000c2",
  saved: true,
  lines: [
    { kind: "main_fabric", label: "Crepe", quantityMilli: 4000, unitPiastres: 32000, totalPiastres: 128000 },
    { kind: "labour", label: null, quantityMilli: 1000, unitPiastres: 307000, totalPiastres: 307000 },
    { kind: "overhead", label: null, quantityMilli: 1000, unitPiastres: 0, totalPiastres: 0 },
  ],
  overheadPercent: 0,
  costPiastres: 435000,
  marginPercent: 80,
  suggestedPiastres: 783000,
  roundedPiastres: 785000,
  finalPiastres: 785000,
  updatedAt: null,
};

describe("parseQuantityMilli", () => {
  it("reads units into milli-units with Latin or Arabic digits and either decimal mark", () => {
    expect(parseQuantityMilli("4")).toBe(4000);
    expect(parseQuantityMilli("3.5")).toBe(3500);
    expect(parseQuantityMilli("٣٫٥")).toBe(3500);
    expect(parseQuantityMilli("2,25")).toBe(2250);
  });

  it("rejects empty text, text, negatives and four decimals", () => {
    for (const bad of ["", "abc", "-1", "1.2345"]) expect(parseQuantityMilli(bad)).toBeNull();
  });
});

describe("draftFromQuote", () => {
  it("drops the computed overhead line and keeps unit costs and the margin", () => {
    const draft = draftFromQuote(QUOTE);
    expect(draft.lines.map((l) => [l.kind, l.quantity, l.unit, l.label])).toEqual([
      ["main_fabric", "4", "320", "Crepe"],
      ["labour", "1", "3070", ""],
    ]);
    expect(draft.margin).toBe(80);
    expect(draft.rounded).toBe(true);
  });

  it("starts unrounded for a prefill", () => {
    expect(draftFromQuote({ ...QUOTE, saved: false }).rounded).toBe(false);
  });
});

describe("toLineInputs and toSaveInput", () => {
  it("sends explicit unit costs, quantity in milli-units and the rounding", () => {
    const draft = draftFromQuote(QUOTE);
    const body = toSaveInput(draft, 0);
    expect(body?.lines).toEqual([
      { kind: "main_fabric", label: "Crepe", quantityMilli: 4000, unitPiastres: 32000 },
      { kind: "labour", label: null, quantityMilli: 1000, unitPiastres: 307000 },
    ]);
    expect(body).toMatchObject({ marginPercent: 80, overheadPercent: 0, rounding: "50" });
  });

  it("refuses an empty quantity", () => {
    const line: DraftLine = { ...emptyLine("lining"), quantity: "" };
    expect(toLineInputs([line])).toBeNull();
  });

  it("adds and removes lines", () => {
    const lines = [emptyLine("lining"), emptyLine("labour")];
    expect(lines[0]?.id).not.toBe(lines[1]?.id);
    expect(toLineInputs(lines)).toHaveLength(2);
  });
});

describe("priceDraft", () => {
  it("makes the board's example: cost 4,350 at 80% is 7,830, rounded 7,850, profit 3,480", () => {
    const price = priceDraft({ ...draftFromQuote(QUOTE), rounded: false }, 0);
    expect(price?.quote.costPiastres).toBe(435000);
    expect(price?.quote.suggestedPiastres).toBe(783000);
    expect(price?.quote.roundedPiastres).toBe(785000);
    expect(price?.profitPiastres).toBe(348000);
  });

  it("takes the rounded price when rounding is on", () => {
    expect(priceDraft(draftFromQuote(QUOTE), 0)?.finalPiastres).toBe(785000);
  });

  it("margin 0 means no profit", () => {
    expect(priceDraft({ ...draftFromQuote(QUOTE), margin: 0, rounded: false }, 0)?.profitPiastres).toBe(0);
  });

  it("is null when a line is invalid", () => {
    const draft: PricingDraft = {
      lines: [{ ...emptyLine("lining"), unit: "x" }],
      margin: 10,
      rounded: false,
    };
    expect(priceDraft(draft, 10)).toBeNull();
  });

  it("property: the cost equals priceQuote on the parsed lines, and the suggestion never falls as the margin grows", () => {
    const line = fc.record({
      kind: fc.constantFrom("main_fabric", "lining", "accessories", "outsourced", "labour"),
      quantity: fc.integer({ min: 0, max: 20000 }).map((n) => String(n / 1000)),
      unit: fc.integer({ min: 0, max: 5_000_000 }).map((n) => String(n / 100)),
    });
    fc.assert(
      fc.property(
        fc.array(line, { maxLength: 6 }),
        fc.integer({ min: 0, max: 100 }),
        fc.integer({ min: 0, max: 400 }),
        (raw, overhead, margin) => {
          const lines = raw.map((l, i) => ({ ...l, id: `p${i}`, label: "" }));
          const inputs = toLineInputs(lines);
          expect(inputs).not.toBeNull();
          const a = priceDraft({ lines, margin, rounded: false }, overhead);
          expect(a?.quote.costPiastres).toBe(priceQuote(inputs ?? [], null, overhead, margin).costPiastres);
          const b = priceDraft({ lines, margin: margin + 1, rounded: false }, overhead);
          expect(b?.quote.suggestedPiastres).toBeGreaterThanOrEqual(a?.quote.suggestedPiastres ?? 0);
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe("clampMargin", () => {
  it("keeps the margin between 0 and the limit", () => {
    expect(clampMargin(-5, 500)).toBe(0);
    expect(clampMargin(900, 500)).toBe(500);
    expect(clampMargin(Number.NaN, 500)).toBe(0);
    expect(clampMargin(12.6, 500)).toBe(13);
  });
});

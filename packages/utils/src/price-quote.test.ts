import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  isMarkupBelow,
  lineTotalPiastres,
  markupPercent,
  priceQuote,
  roundToNearest50Egp,
  suggestedPiastres,
  type PriceLineInput,
} from "./price-quote";

/** The board's example: 4,350 EGP of cost without overhead. */
const BOARD_LINES: PriceLineInput[] = [
  { kind: "main_fabric", quantityMilli: 2500, unitPiastres: 100000 },
  { kind: "lining", quantityMilli: 1000, unitPiastres: 50000 },
  { kind: "accessories", quantityMilli: 7000, unitPiastres: 5000 },
  { kind: "labour", quantityMilli: 4000, unitPiastres: null },
];

describe("priceQuote", () => {
  it("turns the board's cost of 4,350 EGP at 80% into 7,830 EGP (7,850 rounded)", () => {
    const quote = priceQuote(BOARD_LINES, 25000, 0, 80);
    expect(quote.costPiastres).toBe(435000);
    expect(quote.suggestedPiastres).toBe(783000);
    expect(quote.roundedPiastres).toBe(785000);
  });
  it("takes the hourly rate for a labour line without a unit cost", () => {
    const labour = priceQuote(BOARD_LINES, 25000, 0, 0).lines.find((line) => line.kind === "labour");
    expect(labour).toMatchObject({ unitPiastres: 25000, totalPiastres: 100000 });
  });
  it("adds overhead as a percent of the other lines", () => {
    const quote = priceQuote(BOARD_LINES, 25000, 10, 0);
    expect(quote.lines.at(-1)).toMatchObject({ kind: "overhead", totalPiastres: 43500 });
    expect(quote.costPiastres).toBe(478500);
  });
  it("rounds half up", () => {
    expect(lineTotalPiastres(500, 1)).toBe(1);
    expect(lineTotalPiastres(499, 1)).toBe(0);
    expect(suggestedPiastres(1, 50)).toBe(2);
    expect(roundToNearest50Egp(2500)).toBe(5000);
    expect(roundToNearest50Egp(2499)).toBe(0);
  });
});

describe("markup helpers", () => {
  it("reads a markup on cost", () => {
    expect(markupPercent(783000, 435000)).toBe(80);
    expect(markupPercent(100, 0)).toBeNull();
  });
  it("compares exactly with the threshold", () => {
    expect(isMarkupBelow(11499, 10000, 15)).toBe(true);
    expect(isMarkupBelow(11500, 10000, 15)).toBe(false);
    expect(isMarkupBelow(500, 0, 15)).toBe(false);
  });
});

describe("priceQuote (property)", () => {
  const line = fc.record({
    kind: fc.constantFrom<PriceLineInput["kind"]>(
      "main_fabric",
      "lining",
      "accessories",
      "outsourced",
      "labour",
    ),
    quantityMilli: fc.integer({ min: 0, max: 100_000 }),
    unitPiastres: fc.option(fc.integer({ min: 0, max: 1_000_000 }), { nil: null }),
  });
  const margin = fc.integer({ min: 0, max: 500 });
  const quote = fc.record({
    lines: fc.array(line, { maxLength: 20 }),
    rate: fc.option(fc.integer({ min: 0, max: 1_000_000 }), { nil: null }),
    overhead: fc.integer({ min: 0, max: 100 }),
    margin,
  });

  it("has a cost equal to the sum of its lines and never negative", () => {
    fc.assert(
      fc.property(quote, (q) => {
        const priced = priceQuote(q.lines, q.rate, q.overhead, q.margin);
        expect(priced.costPiastres).toBe(priced.lines.reduce((sum, one) => sum + one.totalPiastres, 0));
        expect(priced.costPiastres).toBeGreaterThanOrEqual(0);
        expect(Number.isInteger(priced.suggestedPiastres)).toBe(true);
      }),
    );
  });
  it("never lowers the suggestion when the margin rises", () => {
    fc.assert(
      fc.property(quote, margin, (q, other) => {
        const [low, high] = q.margin <= other ? [q.margin, other] : [other, q.margin];
        expect(priceQuote(q.lines, q.rate, q.overhead, high).suggestedPiastres).toBeGreaterThanOrEqual(
          priceQuote(q.lines, q.rate, q.overhead, low).suggestedPiastres,
        );
      }),
    );
  });
  it("suggests at least the cost and offers a multiple of 50 EGP", () => {
    fc.assert(
      fc.property(quote, (q) => {
        const priced = priceQuote(q.lines, q.rate, q.overhead, q.margin);
        expect(priced.suggestedPiastres).toBeGreaterThanOrEqual(priced.costPiastres);
        expect(priced.roundedPiastres % 5000).toBe(0);
        expect(Math.abs(priced.roundedPiastres - priced.suggestedPiastres)).toBeLessThanOrEqual(2500);
      }),
    );
  });
});

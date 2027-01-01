import { describe, expect, it } from "vitest";
import { chartBars, describeChange, formatToday, greetingFor, monthName, thousandsOf } from "./home-view";

/**
 * Six months with the given piastres.
 *
 * @param values - Piastres per month, oldest first.
 * @returns The monthly series.
 */
const months = (values: number[]) =>
  values.map((collectedPiastres, i) => ({ month: `2026-0${i + 1}`, collectedPiastres }));

describe("greetingFor", () => {
  it("changes at noon and at six", () => {
    expect([0, 11, 12, 17, 18, 23].map(greetingFor)).toEqual([
      "morning",
      "morning",
      "afternoon",
      "afternoon",
      "evening",
      "evening",
    ]);
  });
});

describe("describeChange", () => {
  it("names the direction and drops the sign", () => {
    expect(describeChange(12)).toEqual({ direction: "up", percent: 12 });
    expect(describeChange(-30)).toEqual({ direction: "down", percent: 30 });
    expect(describeChange(0)).toEqual({ direction: "same", percent: 0 });
    expect(describeChange(null)).toEqual({ direction: "none", percent: 0 });
  });
});

describe("chartBars", () => {
  it("makes the biggest month the tallest and marks the last as current", () => {
    const bars = chartBars(months([100, 200, 400, 0, 0, 200]));
    expect(bars.map((b) => b.heightPercent)).toEqual([22, 43, 86, 0, 0, 43]);
    expect(bars.map((b) => b.current)).toEqual([false, false, false, false, false, true]);
  });

  it("keeps an empty series flat", () => {
    expect(chartBars(months([0, 0, 0, 0, 0, 0])).every((b) => b.heightPercent === 0)).toBe(true);
  });
});

describe("labels", () => {
  it("shortens piastres to thousands of pounds with one decimal", () => {
    expect(thousandsOf(4_820_000)).toBeCloseTo(48.2, 5);
    expect(thousandsOf(0)).toBe(0);
  });

  it("names a month and formats today in Cairo with Western digits", () => {
    expect(monthName("2026-11", "en")).toBe("November");
    expect(monthName("2026-11", "en", "short")).toBe("Nov");
    expect(formatToday(new Date("2026-11-14T10:00:00Z"), "en")).toBe("Saturday, November 14");
    expect(formatToday(new Date("2026-11-14T22:30:00Z"), "en")).toBe("Sunday, November 15");
  });
});

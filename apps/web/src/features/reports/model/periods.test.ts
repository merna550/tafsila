import { describe, expect, it } from "vitest";
import { addDays, periodProblem, presetRange } from "./periods";

describe("presetRange", () => {
  it("last month is the whole previous month, across a year end", () => {
    expect(presetRange("lastMonth", "2026-12-17", null).range).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(presetRange("lastMonth", "2027-01-05", null).range).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(presetRange("lastMonth", "2026-03-31", null).range).toEqual({ from: "2026-02-01", to: "2026-02-28" });
  });

  it("3 months starts on the first of the month two months back", () => {
    expect(presetRange("threeMonths", "2026-12-17", null).range).toEqual({ from: "2026-10-01", to: "2026-12-17" });
    expect(presetRange("threeMonths", "2026-02-10", null).range).toEqual({ from: "2025-12-01", to: "2026-02-10" });
  });

  it("this year starts on 1 January, also on 1 January itself", () => {
    expect(presetRange("thisYear", "2026-12-17", null).range).toEqual({ from: "2026-01-01", to: "2026-12-17" });
    expect(presetRange("thisYear", "2026-01-01", null).range).toEqual({ from: "2026-01-01", to: "2026-01-01" });
  });

  it("since the first order starts at the oldest order, or today when there is none", () => {
    expect(presetRange("sinceFirstOrder", "2026-12-17", "2026-06-02")).toEqual({
      range: { from: "2026-06-02", to: "2026-12-17" },
      capped: false,
    });
    expect(presetRange("sinceFirstOrder", "2026-12-17", null).range).toEqual({ from: "2026-12-17", to: "2026-12-17" });
  });

  it("caps since the first order at 366 days and says so", () => {
    const result = presetRange("sinceFirstOrder", "2026-12-17", "2020-01-01");
    expect(result.capped).toBe(true);
    expect(result.range).toEqual({ from: "2025-12-17", to: "2026-12-17" });
    expect(periodProblem(result.range)).toBeNull();
  });
});

describe("periodProblem", () => {
  it("accepts one day and 366 days", () => {
    expect(periodProblem({ from: "2026-12-01", to: "2026-12-01" })).toBeNull();
    expect(periodProblem({ from: "2025-12-17", to: "2026-12-17" })).toBeNull();
  });

  it("names what is wrong", () => {
    expect(periodProblem({ from: "", to: "2026-12-01" })).toBe("missing");
    expect(periodProblem({ from: "2026-12-02", to: "2026-12-01" })).toBe("order");
    expect(periodProblem({ from: "2025-12-16", to: "2026-12-17" })).toBe("tooLong");
  });
});

describe("addDays", () => {
  it("moves across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

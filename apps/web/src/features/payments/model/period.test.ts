import { describe, expect, it } from "vitest";
import { cairoToday } from "@/shared/format";
import { periodRange } from "./period";

const NOW = new Date("2026-12-17T10:00:00Z");

describe("periodRange", () => {
  it("starts this month on the first and ends today", () => {
    expect(periodRange("month", NOW)).toEqual({ from: "2026-12-01", to: "2026-12-17" });
  });

  it("reaches two months back for 3 months, across a year end", () => {
    expect(periodRange("threeMonths", NOW)).toEqual({ from: "2026-10-01", to: "2026-12-17" });
    expect(periodRange("threeMonths", new Date("2027-01-10T10:00:00Z"))).toEqual({
      from: "2026-11-01",
      to: "2027-01-10",
    });
  });

  it("takes the calendar year to date for the year", () => {
    expect(periodRange("year", NOW)).toEqual({ from: "2026-01-01", to: "2026-12-17" });
  });
});

describe("cairoToday", () => {
  it("uses the Cairo day, not the UTC day, just after local midnight", () => {
    expect(cairoToday(new Date("2026-12-16T22:30:00Z"))).toBe("2026-12-17");
    expect(cairoToday(new Date("2026-07-01T21:30:00Z"))).toBe("2026-07-02");
  });
});

import { describe, expect, it } from "vitest";
import {
  formatCairoDate,
  formatCairoDay,
  formatCairoDayYear,
  formatCairoTime,
} from "./format-cairo-date-time";

const MOMENT = new Date("2026-12-15T21:30:00Z");

describe("Cairo date and time", () => {
  it("shows the Cairo day and time in English", () => {
    expect(formatCairoDate(MOMENT, "en")).toBe("December 15");
    expect(formatCairoTime(MOMENT, "en")).toBe("23:30");
  });

  it("uses Western digits in Arabic", () => {
    expect(formatCairoDate(MOMENT, "ar")).toMatch(/^15 /);
    expect(formatCairoTime(MOMENT, "ar")).toBe("23:30");
  });

  it("formats a day text the same in summer and winter time", () => {
    expect(formatCairoDay("2026-12-17", "en")).toBe("December 17");
    expect(formatCairoDay("2026-07-01", "en")).toBe("July 1");
  });
});

describe("formatCairoDayYear", () => {
  it("writes the day with its year in both languages, Western digits", () => {
    expect(formatCairoDayYear("2026-12-15", "en")).toBe("December 15, 2026");
    expect(formatCairoDayYear("2026-12-15", "ar")).toBe("15 ديسمبر 2026");
  });
});

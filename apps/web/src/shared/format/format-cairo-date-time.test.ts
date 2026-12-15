import { describe, expect, it } from "vitest";
import { formatCairoDate, formatCairoTime } from "./format-cairo-date-time";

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
});

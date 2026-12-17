import { describe, expect, it } from "vitest";
import { changePercent, weekStart } from "./workshop-home";

describe("weekStart", () => {
  it("starts the week on Saturday", () => {
    expect(weekStart("2026-12-12")).toBe("2026-12-12"); // Saturday
    expect(weekStart("2026-12-13")).toBe("2026-12-12"); // Sunday
    expect(weekStart("2026-12-17")).toBe("2026-12-12"); // Thursday
    expect(weekStart("2026-12-18")).toBe("2026-12-12"); // Friday: still the same week
    expect(weekStart("2026-12-19")).toBe("2026-12-19"); // next Saturday
  });

  it("crosses a month and a year", () => {
    expect(weekStart("2027-01-01")).toBe("2026-12-26");
  });
});

describe("changePercent", () => {
  it("rounds to a whole percent, up or down", () => {
    expect(changePercent(112, 100)).toBe(12);
    expect(changePercent(50, 200)).toBe(-75);
    expect(changePercent(0, 100)).toBe(-100);
  });

  it("is null when last month collected nothing", () => {
    expect(changePercent(500, 0)).toBeNull();
    expect(changePercent(0, 0)).toBeNull();
  });
});

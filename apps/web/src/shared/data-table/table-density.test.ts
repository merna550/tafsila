import { describe, expect, it } from "vitest";
import { parseDensity } from "./table-density";

describe("parseDensity", () => {
  it("accepts the two known values", () => {
    expect(parseDensity("compact")).toBe("compact");
    expect(parseDensity("comfortable")).toBe("comfortable");
  });
  it("falls back to comfortable for anything else", () => {
    expect(parseDensity(null)).toBe("comfortable");
    expect(parseDensity("tiny")).toBe("comfortable");
    expect(parseDensity(3)).toBe("comfortable");
  });
});

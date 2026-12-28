import { describe, expect, it } from "vitest";
import { parseStartMode, resolveStartMode } from "./start-mode";

describe("parseStartMode", () => {
  it("accepts the live modes and drops anything else", () => {
    expect(parseStartMode("library")).toBe("library");
    expect(parseStartMode("file")).toBe("file");
    expect(parseStartMode("scratch")).toBeUndefined();
    expect(parseStartMode(undefined)).toBeUndefined();
  });
});

describe("resolveStartMode", () => {
  it("lets the address win", () => {
    expect(resolveStartMode("file", 5)).toBe("file");
  });
  it("defaults to the library with designs and to the file card without", () => {
    expect(resolveStartMode(undefined, 3)).toBe("library");
    expect(resolveStartMode(undefined, 0)).toBe("file");
  });
  it("waits while the designs load", () => {
    expect(resolveStartMode(undefined, null)).toBeNull();
  });
});

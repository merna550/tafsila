import { describe, expect, it } from "vitest";
import { resolveNextPath } from "./next-path";

describe("resolveNextPath", () => {
  it("keeps a same-site path and drops the English prefix", () => {
    expect(resolveNextPath("/home")).toBe("/home");
    expect(resolveNextPath("/en/home")).toBe("/home");
    expect(resolveNextPath("/en")).toBe("/home");
  });

  it.each(["//evil.com", "https://evil.com", "/\\evil.com", "", null, undefined])(
    "falls back to the home for %s",
    (value) => {
      expect(resolveNextPath(value)).toBe("/home");
    },
  );
});

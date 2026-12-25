import { describe, expect, it } from "vitest";
import { isAuthScreenPath } from "./auth-paths";

describe("isAuthScreenPath", () => {
  it("is true for the four framed screens only", () => {
    for (const path of ["/sign-in", "/sign-up", "/forgot-password", "/reset-password"]) {
      expect(isAuthScreenPath(path)).toBe(true);
    }
    for (const path of ["/", "/verify", "/dashboard", "/sign-in/x"])
      expect(isAuthScreenPath(path)).toBe(false);
  });
});

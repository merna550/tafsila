import { describe, expect, it } from "vitest";
import { extensionOf } from "./portfolio";

describe("extensionOf", () => {
  it("keeps an accepted image extension and falls back to jpg for anything else", () => {
    expect(extensionOf("u/o/1.png")).toBe("png");
    expect(extensionOf("u/o/2.webp")).toBe("webp");
    expect(extensionOf("u/o/3.exe")).toBe("jpg");
    expect(extensionOf("u/o/noext")).toBe("jpg");
    expect(extensionOf("u/o/4.JPG")).toBe("jpg");
  });
});

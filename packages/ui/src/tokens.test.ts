import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Text of a source file in this package.
 *
 * @param name - File name next to this test.
 * @returns The file's text.
 */
const read = (name: string): string => readFileSync(new URL(name, import.meta.url), "utf8");

/**
 * Reads the stacking-order tokens (`--z-name: number;`) from the token sheet.
 *
 * @returns Token name to z-index.
 */
function stackingOrder(): Map<string, number> {
  const order = new Map<string, number>();
  for (const match of read("tokens.css").matchAll(/--z-([a-z]+):\s*(\d+);/g)) {
    order.set(match[1] ?? "", Number(match[2]));
  }
  return order;
}

describe("stacking order tokens", () => {
  it("puts popovers (selects, tooltips) above dialogs and below toasts", () => {
    const order = stackingOrder();
    expect(order.get("popover")).toBeGreaterThan(order.get("modal") ?? Number.POSITIVE_INFINITY);
    expect(order.get("popover")).toBeLessThan(order.get("toast") ?? Number.NEGATIVE_INFINITY);
  });

  it("keeps the layers in the documented order", () => {
    const order = stackingOrder();
    const layers = ["sticky", "overlay", "modal", "popover", "toast"].map((name) => order.get(name) ?? NaN);
    expect(layers).toEqual([...layers].sort((a, b) => a - b));
  });

  it("exposes a z-popover utility and no longer defines z-dropdown", () => {
    const css = read("tokens.css");
    expect(css).toContain("@utility z-popover {");
    expect(css).not.toContain("z-dropdown");
  });
});

describe("overlay components sit on the popover layer", () => {
  it("renders select menus and tooltips with z-popover", () => {
    expect(read("select.tsx")).toMatch(/"z-popover /);
    expect(read("tooltip.tsx")).toContain('className="z-popover ');
  });
});

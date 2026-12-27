import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DIALOG_WIDTH } from "./dialog";
import { SHEET_SIDE_CLASSES } from "./sheet";

/**
 * Text of a source file in this package.
 *
 * @param name - File name next to this test.
 * @returns The file's text.
 */
const read = (name: string): string => readFileSync(new URL(name, import.meta.url), "utf8");

const css = read("tokens.css");

describe("motion tokens", () => {
  it("defines the three durations and the one easing curve", () => {
    expect(css).toContain("--duration-fast: 120ms;");
    expect(css).toContain("--duration-base: 200ms;");
    expect(css).toContain("--duration-slow: 320ms;");
    expect(css).toContain("--ease-standard: cubic-bezier(0.2, 0.8, 0.2, 1);");
  });

  it("builds every animate-* utility from the tokens only", () => {
    const rules = [...css.matchAll(/@utility animate-([a-z-]+) \{\s*animation: ([^;]+);/g)];
    expect(rules.length).toBeGreaterThanOrEqual(16);
    expect(rules.map(([, name]) => name)).toEqual(expect.arrayContaining(["rise", "grow"]));
    for (const [, name, value] of rules) {
      expect(value, `animate-${name}`).toMatch(
        /var\(--duration-(fast|base|slow)\) var\(--ease-standard\) both$/,
      );
    }
  });

  it("animates only opacity and transform", () => {
    const keyframes = [...css.matchAll(/@keyframes ([a-z-]+) \{([\s\S]*?)\n\}/g)]
      .filter((m) => m[1] !== "shimmer")
      .map((m) => m[2] ?? "");
    expect(keyframes.length).toBeGreaterThan(0);
    for (const body of keyframes) {
      for (const [, property] of body.matchAll(/^\s{4}([a-z-]+):/gm)) {
        expect(["opacity", "transform"]).toContain(property);
      }
    }
  });

  it("allows background-position only in the skeleton shimmer, and turns it off for reduced motion", () => {
    const shimmer = /@keyframes shimmer \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? "";
    expect(shimmer).toContain("background-position");
    expect(shimmer).not.toMatch(/transform|opacity|width|height/);
    expect(css.lastIndexOf("@media (prefers-reduced-motion: reduce)")).toBeGreaterThan(
      css.indexOf("@utility skeleton-shimmer"),
    );
  });

  it("switches animation and transition off for reduced motion", () => {
    const block = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(block).toContain("animation: none !important;");
    expect(block).toContain("transition: none !important;");
  });

  it("mirrors the sheet slide in RTL through a direction sign", () => {
    expect(css).toContain('[dir="rtl"] {\n  --dir-sign: -1;');
    expect(css).toContain("translateX(calc(-100% * var(--dir-sign)))");
  });
});

describe("overlay motion classes", () => {
  it("gives every sheet edge an enter and an exit animation", () => {
    for (const [side, classes] of Object.entries(SHEET_SIDE_CLASSES)) {
      expect(classes).toContain(`state-open:animate-slide-in-${side}`);
      expect(classes).toContain(`state-closed:animate-slide-out-${side}`);
    }
  });

  it("animates the dialog overlay and panel, the select, the tooltip and the toast", () => {
    expect(read("modal-frame.tsx")).toContain("state-open:animate-fade-in");
    expect(read("dialog.tsx")).toContain("state-closed:animate-pop-out");
    expect(read("select.tsx")).toContain("state-open:animate-pop-in");
    expect(read("tooltip.tsx")).toContain("animate-tip-in");
    expect(read("toast.tsx")).toContain("state-closed:animate-toast-out");
    expect(Object.keys(DIALOG_WIDTH)).toHaveLength(3);
  });
});

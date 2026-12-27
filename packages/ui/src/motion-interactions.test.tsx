import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { Card } from "./card";
import { optionCardClass } from "./option-card";
import { LIFT_CLASSES, PRESS_CLASSES } from "./styles";

const css = readFileSync(new URL("tokens.css", import.meta.url), "utf8");

/**
 * Body of one `@utility` rule in tokens.css.
 *
 * @param name - Utility name.
 * @returns The text between the braces.
 */
function utilityBody(name: string): string {
  const start = css.indexOf(`@utility ${name} {`);
  return css.slice(start, css.indexOf("\n}\n", start));
}

describe("press and lift", () => {
  it("shares one recipe by class name", () => {
    expect(PRESS_CLASSES).toBe("press");
    expect(LIFT_CLASSES).toBe("lift");
  });

  it("lifts an interactive Card and not a plain one", () => {
    expect(renderToStaticMarkup(<Card interactive>x</Card>)).toMatch(/class="[^"]*\blift\b/);
    expect(renderToStaticMarkup(<Card>y</Card>)).not.toMatch(/\blift\b/);
  });

  it("gives enabled option cards press and lift, disabled ones neither", () => {
    const on = optionCardClass({ selected: false, disabled: false, lowConfidence: false });
    const off = optionCardClass({ selected: false, disabled: true, lowConfidence: false });
    expect(on).toContain("press");
    expect(on).toContain("lift");
    expect(off).not.toContain("press");
    expect(off).not.toContain("lift");
  });

  it("builds the utilities from the tokens and animates only transform, shadow and colours", () => {
    for (const name of ["press", "lift"]) {
      const body = utilityBody(name);
      expect(body).toMatch(/var\(--duration-(fast|base)\)/);
      expect(body).toContain("var(--ease-standard)");
      const property = /transition-property: ([^;]+);/.exec(body)?.[1] ?? "";
      for (const p of property.split(",").map((x) => x.trim())) {
        expect(["scale", "translate", "box-shadow", "background-color", "border-color"]).toContain(p);
      }
      expect(body).not.toMatch(/\b(width|height|top|margin)\b\s*:/);
    }
  });

  it("lifts only on hover devices and never with reduced motion", () => {
    const body = utilityBody("lift");
    expect(body).toContain("(hover: hover)");
    expect(body).toContain("prefers-reduced-motion: no-preference");
    expect(utilityBody("press")).toContain("prefers-reduced-motion: reduce");
  });
});

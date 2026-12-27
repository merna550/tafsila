import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Chip } from "./chip";

describe("Chip", () => {
  it("exposes selection with aria-pressed", () => {
    expect(renderToStaticMarkup(<Chip selected>x</Chip>)).toContain('aria-pressed="true"');
    expect(renderToStaticMarkup(<Chip selected={false}>x</Chip>)).toContain('aria-pressed="false"');
  });

  it("uses the soft fill when selected and a line when not, with a 44px target", () => {
    const on = renderToStaticMarkup(<Chip selected>x</Chip>);
    const off = renderToStaticMarkup(<Chip selected={false}>x</Chip>);
    expect(on).toContain("bg-primary-soft");
    expect(off).toContain("border-line");
    expect(on).toContain("min-h-11");
    expect(on).toContain("press");
  });
});

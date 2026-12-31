import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "./button";

describe("Button", () => {
  it("renders a non-submitting button by default", () => {
    const html = renderToStaticMarkup(<Button>ابدئي</Button>);
    expect(html).toContain('type="button"');
    expect(html).toContain("ابدئي");
  });

  it("applies the requested variant with token classes", () => {
    const html = renderToStaticMarkup(<Button variant="secondary">x</Button>);
    expect(html).toContain("border-line bg-surface text-text");
    expect(html).not.toContain("border-border");
    expect(html).not.toContain("rose-");
  });

  it("has four kinds only: no ghost and no dangerOutline", () => {
    // @ts-expect-error ghost was renamed to text
    renderToStaticMarkup(<Button variant="ghost">x</Button>);
    // @ts-expect-error dangerOutline was removed (a secondary trigger opens a confirm dialog)
    renderToStaticMarkup(<Button variant="dangerOutline">x</Button>);
    const html = renderToStaticMarkup(<Button variant="text">x</Button>);
    expect(html).toContain("text-primary");
    expect(html).toContain("press");
  });

  it("lifts the primary button by 1px only without reduced motion", () => {
    expect(renderToStaticMarkup(<Button>x</Button>)).toContain("motion-safe:hover:-translate-y-px");
    expect(renderToStaticMarkup(<Button variant="secondary">x</Button>)).not.toContain("translate-y");
  });

  it("keeps a 44px touch target and merges extra classes", () => {
    const html = renderToStaticMarkup(<Button className="ms-4">x</Button>);
    expect(html).toContain("min-h-11");
    expect(html).toContain("ms-4");
  });
});

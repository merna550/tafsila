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
    expect(html).toContain("bg-primary-soft");
    expect(html).not.toContain("border-border");
    expect(html).not.toContain("rose-");
  });

  it("renders the quiet danger variant as red text on a soft red fill, without an outline", () => {
    const html = renderToStaticMarkup(<Button variant="dangerOutline">x</Button>);
    expect(html).toContain("bg-danger-soft");
    expect(html).toContain("text-danger");
    expect(html).not.toContain("border-danger");
    expect(html).toContain("motion-reduce:transform-none");
  });

  it("keeps a 44px touch target and merges extra classes", () => {
    const html = renderToStaticMarkup(<Button className="ms-4">x</Button>);
    expect(html).toContain("min-h-11");
    expect(html).toContain("ms-4");
  });
});

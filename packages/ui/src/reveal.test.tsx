import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { REVEAL_MAX_INDEX, Reveal } from "./reveal";

describe("Reveal", () => {
  it("renders its children inside an animate-rise block", () => {
    const html = renderToStaticMarkup(<Reveal>hello</Reveal>);
    expect(html).toContain("animate-rise");
    expect(html).toContain(">hello<");
    expect(html).toContain("--reveal-delay:0ms");
  });

  it("delays each sibling by 60 ms", () => {
    expect(renderToStaticMarkup(<Reveal index={3}>x</Reveal>)).toContain("--reveal-delay:180ms");
  });

  it("caps the stagger so long lists do not wait", () => {
    const html = renderToStaticMarkup(<Reveal index={40}>x</Reveal>);
    expect(html).toContain(`--reveal-delay:${REVEAL_MAX_INDEX * 60}ms`);
  });

  it("keeps a caller's class and native props", () => {
    const html = renderToStaticMarkup(
      <Reveal className="mt-2" data-testid="r">
        x
      </Reveal>,
    );
    expect(html).toContain("mt-2");
    expect(html).toContain('data-testid="r"');
  });
});

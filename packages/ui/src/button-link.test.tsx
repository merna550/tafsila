import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ButtonLink } from "./button-link";

describe("ButtonLink", () => {
  it("renders an anchor with the primary classes by default", () => {
    const html = renderToStaticMarkup(<ButtonLink href="/x">افتحي</ButtonLink>);
    expect(html).toContain("<a ");
    expect(html).toContain("bg-primary");
    expect(html).toContain("min-h-11");
  });

  it("applies the requested variant", () => {
    const html = renderToStaticMarkup(
      <ButtonLink href="/x" variant="secondary">
        x
      </ButtonLink>,
    );
    expect(html).toContain("border-line bg-surface text-text");
  });

  it("styles a child link with asChild instead of nesting anchors", () => {
    const html = renderToStaticMarkup(
      <ButtonLink asChild>
        <a href="/y">y</a>
      </ButtonLink>,
    );
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain("min-h-11");
  });
});

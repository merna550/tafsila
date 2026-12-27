import type { AnchorHTMLAttributes } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { StartCards } from "./StartCards";

vi.mock("@/shared/i18n", () => ({
  Link: ({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...rest} />,
}));

describe("StartCards", () => {
  it("links the photo card to the photo step and the block card to the garment types", () => {
    const html = renderWithIntl(<StartCards />, "en");
    expect(html).toContain('href="/designs/new/photos"');
    expect(html).toContain('href="#garment-type"');
  });

  it("shows the copy card as disabled with the visible text Soon", () => {
    const html = renderWithIntl(<StartCards />, "en");
    expect(html).toContain("Copy one of mine");
    expect(html).toContain('aria-disabled="true"');
    expect(html).toContain("Soon");
    expect(html.match(/<a /g)).toHaveLength(2);
  });
});

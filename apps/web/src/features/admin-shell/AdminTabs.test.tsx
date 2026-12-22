import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { AdminTabsView } from "./AdminTabs";

vi.mock("@/shared/i18n", () => ({
  Link: ({ href, ...rest }: { href: string }) => <a href={href} {...rest} />,
  usePathname: () => "/admin/users",
}));

/**
 * Finds the label of the tab marked as the current page.
 *
 * @param html - Rendered markup.
 * @returns The label, or undefined when none is marked.
 */
function activeLabel(html: string): string | undefined {
  return /aria-current="page"[^>]*>([^<]+)</.exec(html)?.[1];
}

describe("AdminTabsView", () => {
  it("shows the heading and the three tabs", () => {
    const html = renderWithIntl(<AdminTabsView pathname="/admin/users" />, "en");
    expect(html).toContain("<h1");
    for (const href of ["/admin/users", "/admin/sizes", "/admin/fabrics"])
      expect(html).toContain(`href="${href}"`);
    expect(activeLabel(html)).toBe("Users");
  });

  it("keeps the rules tab active on the rules page and on a fabric below the catalogue", () => {
    for (const path of ["/admin/fabric-rules", "/admin/fabrics/abc", "/admin/fabrics"]) {
      expect(activeLabel(renderWithIntl(<AdminTabsView pathname={path} />, "en"))).toBe("Fabric rules");
    }
  });

  it("marks the size chart tab on /admin/sizes", () => {
    expect(activeLabel(renderWithIntl(<AdminTabsView pathname="/admin/sizes" />, "en"))).toBe(
      "System size chart",
    );
  });
});

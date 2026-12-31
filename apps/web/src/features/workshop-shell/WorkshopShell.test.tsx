import type { AnchorHTMLAttributes } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { WorkshopShell } from "./WorkshopShell";

let current = "/clients";
vi.mock("@/shared/i18n", () => ({
  Link: ({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...rest} />,
  LocaleSwitch: () => (
    <a data-testid="locale-switch" href="/">
      x
    </a>
  ),
  usePathname: () => current,
}));
vi.mock("@/shared/error-display", () => ({ ConnectionBanner: () => null }));
vi.mock("@/features/incoming-requests", () => ({ RequestsNavBadge: () => <b data-testid="badge">3</b> }));

describe("WorkshopShell", () => {
  it("scopes the page to the workshop theme and shows the page inside the sidebar frame", () => {
    const html = renderWithIntl(
      <WorkshopShell initial="M">
        <p>محتوى</p>
      </WorkshopShell>,
      "ar",
    );
    expect(html).toContain('data-brand="workshop"');
    expect(html).toContain("<aside");
    expect(html).toContain("محتوى");
  });

  it("lists the sections with their entries and marks the current page once", () => {
    const html = renderWithIntl(<WorkshopShell initial="M">x</WorkshopShell>, "ar");
    expect(html).toContain("الورشة");
    expect(html).toContain('href="/clients"');
    expect(html).toContain('href="/designs"');
    expect(html).toContain('href="/settings"');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
  });

  it("marks the clients entry below /clients and nothing on an unrelated path", () => {
    current = "/clients/abc/measurements/new";
    expect(renderWithIntl(<WorkshopShell initial="M">x</WorkshopShell>, "en")).toContain(
      'aria-current="page"',
    );
    current = "/nowhere";
    expect(renderWithIntl(<WorkshopShell initial="M">x</WorkshopShell>, "en")).not.toContain("aria-current");
    current = "/clients";
  });

  it("marks My designs on /designs/new and no other entry", () => {
    current = "/designs/new";
    const html = renderWithIntl(<WorkshopShell initial="M">x</WorkshopShell>, "en");
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toMatch(/aria-current="page"[^>]*href="\/designs"|href="\/designs"[^>]*aria-current="page"/);
    current = "/clients";
  });

  it("has no requests entry, shows the badge inside the Orders link only, and wraps the page without an animation on first render", () => {
    const html = renderWithIntl(<WorkshopShell initial="M">x</WorkshopShell>, "en");
    expect(html).not.toContain("Requests");
    expect(html).not.toContain("requests=1");
    expect(html.match(/data-testid="badge"/g)).toHaveLength(1);
    expect(html).toMatch(/href="\/orders".*<\/svg>Orders<b data-testid="badge"/);
    expect(html).toContain('data-testid="section-content"');
    expect(html).not.toContain("animate-fade-in");
  });

  it("shows the admin entry to admins only, and the language switch and account label", () => {
    const user = renderWithIntl(<WorkshopShell initial="M">x</WorkshopShell>, "en");
    expect(user).not.toContain("/admin/users");
    const admin = renderWithIntl(
      <WorkshopShell initial="M" isAdmin>
        x
      </WorkshopShell>,
      "en",
    );
    expect(admin).toContain("/admin/users");
    expect(admin).toContain('data-testid="locale-switch"');
    expect(admin).toContain("My account");
  });

  it("draws one decorative icon before the name of every entry", () => {
    const html = renderWithIntl(
      <WorkshopShell initial="M" isAdmin>
        x
      </WorkshopShell>,
      "en",
    );
    expect((html.match(/size-5 shrink-0/g) ?? []).length).toBeGreaterThanOrEqual(11);
  });

  it("has no entry for a page that does not exist yet", () => {
    const html = renderWithIntl(<WorkshopShell initial="M">x</WorkshopShell>, "en");
    for (const missing of ["/team"]) expect(html).not.toContain(`href="${missing}"`);
  });

  it("marks Admin for admins on /admin/sizes and Settings on /settings, once each", () => {
    current = "/admin/sizes";
    const admin = renderWithIntl(
      <WorkshopShell initial="M" isAdmin>
        x
      </WorkshopShell>,
      "en",
    );
    expect(admin).toMatch(
      /aria-current="page"[^>]*href="\/admin\/users"|href="\/admin\/users"[^>]*aria-current="page"/,
    );
    expect(admin.match(/aria-current="page"/g)).toHaveLength(1);
    current = "/settings";
    const settings = renderWithIntl(<WorkshopShell initial="M">x</WorkshopShell>, "en");
    expect(settings).toMatch(
      /aria-current="page"[^>]*href="\/settings"|href="\/settings"[^>]*aria-current="page"/,
    );
    current = "/clients";
  });
});

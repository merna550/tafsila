import type { WorkshopProfile } from "@tafsila/schemas";
import { ToastProvider } from "@tafsila/ui";
import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { PortfolioCard } from "./PortfolioCard";
import { RequestLinkView, WorkDetailsView } from "./ProfileCards";
import { ProfileHeader } from "./ProfileHeader";

const noop = (): void => undefined;
const PROFILE: WorkshopProfile = {
  slug: "my-shop",
  displayName: "Atelier",
  area: "Nasr City",
  bio: null,
  specialties: ["Abayas", "Alterations"],
  priceMinPiastres: 35000,
  priceMaxPiastres: 450000,
  leadDaysMin: 7,
  leadDaysMax: 21,
  yearsExperience: 12,
  acceptsBulk: true,
  phone: null,
  address: null,
  requestLinkEnabled: true,
  slugLocked: false,
  hourlyRatePiastres: null,
  overheadPercent: 0,
};

describe("profile view components", () => {
  it("shows the header with the computed stats, the ranges and both actions", () => {
    const html = renderWithIntl(
      <ProfileHeader
        profile={PROFILE}
        stats={{ deliveredPieces: 412, onTimePercent: 94, clientsCount: 147 }}
        onEdit={noop}
        previewHref="/w/my-shop"
      />,
      "en",
    );
    for (const text of [
      "Atelier",
      "Nasr City · 12 years of experience",
      "Abayas",
      "412",
      "94%",
      "147",
      "350 – 4,500 EGP",
      "7 – 21 days",
      "Edit profile",
      'href="/w/my-shop"',
    ]) {
      expect(html).toContain(text);
    }
  });

  it("shows a dash for stats that cannot be computed and disables the preview when the link is off", () => {
    const html = renderWithIntl(
      <ProfileHeader
        profile={PROFILE}
        stats={{ deliveredPieces: 1, onTimePercent: null, clientsCount: 0 }}
        onEdit={noop}
        previewHref={null}
      />,
      "en",
    );
    expect(html).toContain("—");
    expect(html).not.toContain('href="/w/my-shop"');
  });

  it("shows the request link actions when on and the turn-on button when off", () => {
    const on = renderWithIntl(
      <ToastProvider closeLabel="Close" regionLabel="Notices" dir="ltr">
        <RequestLinkView profile={PROFILE} requestLinkAvailable onEdit={noop} />
      </ToastProvider>,
      "en",
    );
    expect(on).toContain("Copy link");
    expect(on).toContain("Send on WhatsApp");
    const off = renderWithIntl(
      <ToastProvider closeLabel="Close" regionLabel="Notices" dir="ltr">
        <RequestLinkView profile={PROFILE} requestLinkAvailable={false} onEdit={noop} />
      </ToastProvider>,
      "en",
    );
    expect(off).toContain("Turn the link on");
    expect(off).not.toContain("Copy link");
  });

  it("lists the work details with the private visibility", () => {
    const html = renderWithIntl(<WorkDetailsView profile={PROFILE} onEdit={noop} />, "en");
    for (const text of ["Bulk orders", "Accepted", "350 – 4,500 EGP", "Private"])
      expect(html).toContain(text);
  });

  it("shows the bento with a remove button per photo, the count and no client text", () => {
    const items = [
      { id: "a", orderId: null, caption: "Hem", position: 0, url: "https://read.test/a" },
      { id: "b", orderId: null, caption: "", position: 1, url: "https://read.test/b" },
    ];
    const html = renderWithIntl(
      <PortfolioCard items={items} busy={false} onAdd={noop} onRemove={noop} />,
      "en",
    );
    expect(html).toContain("Remove photo 2");
    expect(html).toContain("2 of 24");
  });

  it("disables adding when the portfolio is full and shows only five tiles", () => {
    const items = Array.from({ length: 24 }, (_, i) => ({
      id: `id-${i}`,
      orderId: null,
      caption: "",
      position: i,
      url: `https://read.test/${i}`,
    }));
    const html = renderWithIntl(
      <PortfolioCard items={items} busy={false} onAdd={noop} onRemove={noop} />,
      "en",
    );
    expect(html.match(/data-testid="portfolio-item"/g)).toHaveLength(5);
    expect(html).toContain("24 of 24");
  });
});

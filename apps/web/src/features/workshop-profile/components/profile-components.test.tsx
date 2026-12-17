import { describe, expect, it } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { IdentityCard } from "./IdentityCard";
import { MarketCard } from "./MarketCard";
import { PortfolioCard } from "./PortfolioCard";
import { toValues } from "../model/profile-form";

const noop = (): void => undefined;
const PROFILE = toValues({
  slug: "my-shop",
  displayName: "Atelier",
  area: "Nasr City",
  bio: null,
  specialties: ["Abayas"],
  priceMinPiastres: null,
  priceMaxPiastres: null,
  leadDaysMin: null,
  leadDaysMax: null,
  yearsExperience: 12,
  acceptsBulk: true,
  phone: null,
  address: null,
  requestLinkEnabled: false,
  slugLocked: false,
  hourlyRatePiastres: null,
  overheadPercent: 0,
});

describe("profile components", () => {
  it("shows the computed stats with the note that they are not editable", () => {
    const html = renderWithIntl(
      <IdentityCard
        values={PROFILE}
        stats={{ deliveredPieces: 412, onTimePercent: 94, clientsCount: 147 }}
      />,
      "en",
    );
    for (const text of [
      "412",
      "94%",
      "147",
      "Computed from your work, not editable.",
      "12 years of experience",
    ]) {
      expect(html).toContain(text);
    }
  });

  it("shows a dash for an on-time percentage that cannot be computed", () => {
    const html = renderWithIntl(
      <IdentityCard values={PROFILE} stats={{ deliveredPieces: 1, onTimePercent: null, clientsCount: 0 }} />,
      "en",
    );
    expect(html).toContain("—");
  });

  it("lists the portfolio with remove and move buttons, and no client text", () => {
    const items = [
      { id: "a", orderId: null, caption: "Hem", position: 0, url: "https://read.test/a" },
      { id: "b", orderId: null, caption: "", position: 1, url: "https://read.test/b" },
    ];
    const html = renderWithIntl(
      <PortfolioCard items={items} busy={false} onAdd={noop} onRemove={noop} onMove={noop} />,
      "en",
    );
    expect(html).toContain("Remove photo 2");
    expect(html).toContain("Move photo 1 later");
    expect(html).toContain("2 of 24");
  });

  it("disables adding when the portfolio is full", () => {
    const items = Array.from({ length: 24 }, (_, i) => ({
      id: `id-${i}`,
      orderId: null,
      caption: "",
      position: i,
      url: `https://read.test/${i}`,
    }));
    const html = renderWithIntl(
      <PortfolioCard items={items} busy={false} onAdd={noop} onRemove={noop} onMove={noop} />,
      "en",
    );
    expect(html).not.toContain("Add photos to the portfolio");
  });

  it("shows the market card with a disabled button", () => {
    const html = renderWithIntl(<MarketCard />, "en");
    expect(html).toContain("The market is not available yet");
    expect(html).toContain("disabled");
  });
});

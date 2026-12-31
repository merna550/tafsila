import type { LossOrder, SimilarPrice } from "@tafsila/schemas";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { emptyLine, priceDraft, type PricingDraft } from "../model/pricing-draft";
import { CostLinesCard } from "./CostLinesCard";
import { LossWarningCard } from "./LossWarningCard";
import { MarginCard } from "./MarginCard";
import { MarginSlider } from "./MarginSlider";
import { SimilarPricesCard } from "./SimilarPricesCard";

const NOOP = vi.fn();
const LINES = [
  { ...emptyLine("main_fabric"), quantity: "4", unit: "320" },
  { ...emptyLine("labour"), quantity: "10", unit: "435" },
];
const DRAFT: PricingDraft = { lines: LINES, margin: 80, rounded: false };
const PRICE = priceDraft(DRAFT, 0);
const LOSS: LossOrder = {
  orderId: "00000000-0000-4000-8000-0000000000c3",
  number: 12,
  title: "Kaftan",
  clientName: "Mona",
  pricePiastres: 300000,
  costPiastres: 280000,
  marginPercent: 7,
};
const SIMILAR: SimilarPrice = {
  orderId: "00000000-0000-4000-8000-0000000000c4",
  number: 9,
  title: "Evening dress",
  pricePiastres: 800000,
  marginPercent: null,
  month: "2026-09",
};

/**
 * Renders the cost card with a design link or without.
 *
 * @param designId - The linked design.
 * @returns The HTML.
 */
function costCard(designId: string | null): string {
  return renderWithIntl(
    <CostLinesCard
      lines={LINES}
      price={PRICE}
      overheadPercent={0}
      designId={designId}
      onLine={NOOP}
      onAdd={NOOP}
      onRemove={NOOP}
      picker={<span />}
    />,
    "en",
  );
}

describe("CostLinesCard", () => {
  it("shows the total as the sum of the lines (1,280 + 4,350 = 5,630)", () => {
    expect(costCard(null)).toContain("EGP 5,630");
  });

  it("shows the fabric calculator link only with a linked design", () => {
    expect(costCard("d1")).toContain("/designs/d1/pattern");
    expect(costCard(null)).not.toContain("/pattern");
  });

  it("links the settings note to the profile", () => {
    expect(costCard(null)).toContain("/profile");
  });
});

describe("MarginCard and MarginSlider", () => {
  it("shows suggested price, profit and the rounded button", () => {
    const html = renderWithIntl(
      <MarginCard
        margin={80}
        price={PRICE}
        rounded={false}
        busy={false}
        onMargin={NOOP}
        onRounded={NOOP}
        onSetPrice={NOOP}
        onTemplate={NOOP}
      />,
      "en",
    );
    expect(html).toContain("EGP 10,134");
    expect(html).toContain("You make EGP 4,504");
    expect(html).toContain("Round to EGP 10,150");
    expect(html).toContain("Set the price on the order");
    expect(html).toContain("Save as template");
  });

  it("steps by 5 from 0 to 200 and rests at the end for a larger margin", () => {
    const html = renderWithIntl(<MarginSlider id="m" value={300} onChange={NOOP} />, "en");
    expect(html).toContain('step="5"');
    expect(html).toContain('max="200"');
    expect(html).toContain('value="200"');
    expect(html).toContain('aria-valuetext="300 percent"');
  });
});

describe("SimilarPricesCard", () => {
  it("lists a piece with its month and no-quote note", () => {
    const html = renderWithIntl(<SimilarPricesCard items={[SIMILAR]} />, "en");
    expect(html).toContain("Evening dress");
    expect(html).toContain("September");
    expect(html).toContain("no cost saved");
  });

  it("shows the empty note without items, in Arabic too", () => {
    expect(renderWithIntl(<SimilarPricesCard items={[]} />, "ar")).toContain("مفيش قطع زي دي");
  });
});

describe("LossWarningCard", () => {
  it("shows price, cost and the 7% markup", () => {
    const html = renderWithIntl(<LossWarningCard loss={LOSS} />, "en");
    expect(html).toContain("Kaftan was almost a loss");
    expect(html).toContain("EGP 3,000");
    expect(html).toContain("EGP 2,800");
    expect(html).toContain("7%");
  });
});

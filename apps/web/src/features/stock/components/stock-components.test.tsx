import type { StockItem } from "@tafsila/schemas";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { LowStockBanner } from "./LowStockBanner";
import { StockHeading } from "./StockHeading";
import { StockTable } from "./StockTable";

const ITEM: StockItem = {
  id: "i1",
  kind: "fabric",
  name: "ساتان مطفي",
  colour: "كحلي",
  widthCm: 150,
  unit: "cm",
  quantity: 140,
  costPiastres: 32000,
  location: "رف 1",
  lowAt: 200,
  archivedAt: null,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
};
const PIECES: StockItem = {
  ...ITEM,
  id: "i2",
  kind: "accessory",
  name: "سوستة",
  colour: null,
  unit: "piece",
  quantity: 4,
  lowAt: 2,
  widthCm: null,
};

/**
 * Renders an element and returns its HTML.
 *
 * @param node - The element.
 * @param locale - Page language.
 * @returns The HTML text.
 */
const html = (node: React.ReactElement, locale: "ar" | "en" = "en"): string => renderWithIntl(node, locale);

describe("StockTable", () => {
  it("shows cloth in metres and marks a low item red", () => {
    const out = html(<StockTable items={[ITEM, PIECES]} onAction={vi.fn()} />);
    expect(out).toContain("1.4 m");
    expect(out).toContain('data-low="true"');
    expect(out).toContain("4 pieces");
    expect(out.match(/data-low="true"/g)).toHaveLength(2); // the low item, once in the table and once in the phone cards
  });
  it("labels each row button with the item it acts on", () => {
    const out = html(<StockTable items={[ITEM]} onAction={vi.fn()} />);
    expect(out).toContain("Log a purchase of ساتان مطفي · كحلي");
  });
  it("keeps one visible button and puts the other actions behind a named menu", () => {
    const out = html(<StockTable items={[ITEM]} onAction={vi.fn()} />);
    expect(out).toContain("More actions for ساتان مطفي · كحلي");
    expect(out).toContain('aria-haspopup="menu"');
    expect(out).not.toContain("Adjust the count of");
  });
  it("shows a dash for a missing cost and width", () => {
    const out = html(
      <StockTable items={[{ ...ITEM, costPiastres: null, widthCm: null }]} onAction={vi.fn()} />,
    );
    expect(out).toContain("—");
    expect(out).not.toContain("320");
  });
});

describe("LowStockBanner", () => {
  it("names the low items with their remaining quantity", () => {
    const out = html(<LowStockBanner items={[ITEM]} />);
    expect(out).toContain("1 item is almost gone");
    expect(out).toContain("1.4 m");
  });
  it("renders nothing without low items", () => {
    expect(html(<LowStockBanner items={[]} />)).toBe("");
  });
});

describe("StockHeading", () => {
  it("leaves the value out when the API omitted it", () => {
    const out = html(<StockHeading count={3} low={1} valuePiastres={null} actions={null} />);
    expect(out).toContain("3 items");
    expect(out).not.toContain("worth");
  });
  it("shows the value when given", () => {
    expect(html(<StockHeading count={3} low={1} valuePiastres={1840000} actions={null} />)).toContain(
      "worth",
    );
  });
});

describe("StockTable sorting and cards", () => {
  it("has sortable item, remaining and cost headers and none on the others", () => {
    const out = html(<StockTable items={[ITEM, PIECES]} onAction={vi.fn()} />);
    expect(out.match(/<button[^>]*>[^<]*(Item|Remaining|Cost)/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
    expect(out).not.toContain("aria-sort=");
  });
  it("shows every field on the phone card, cost included", () => {
    const out = html(<StockTable items={[ITEM]} onAction={vi.fn()} />);
    expect(out).toContain("@container");
    expect(out).toContain("<dl");
    expect(out.match(/320/g)?.length).toBe(2);
  });
});

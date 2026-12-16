import type { OrderStockUse } from "@tafsila/schemas";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { OrderStockCard } from "./OrderStockCard";

const USE: OrderStockUse = {
  id: "m1",
  itemId: "i1",
  kind: "use",
  quantity: -140,
  orderId: "o1",
  costPiastres: null,
  note: null,
  at: "2026-12-10T10:00:00.000Z",
  by: null,
  itemName: "Satin",
  itemColour: "Navy",
  itemUnit: "cm",
};

describe("OrderStockCard", () => {
  it("lists each use with the item and its quantity", () => {
    const html = renderWithIntl(
      <OrderStockCard uses={[USE]} loading={false} quantityText={() => "1.4 m"} onUse={vi.fn()} />,
      "en",
    );
    expect(html).toContain("Satin · Navy");
    expect(html).toContain("1.4 m");
  });
  it("says nothing was used yet, and offers the button", () => {
    const html = renderWithIntl(
      <OrderStockCard uses={[]} loading={false} quantityText={() => ""} onUse={vi.fn()} />,
      "ar",
    );
    expect(html).toContain("لسه ما اتخصمش");
    expect(html).toContain("استخدام من المخزن");
  });
});

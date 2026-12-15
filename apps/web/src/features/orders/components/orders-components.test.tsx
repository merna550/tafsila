import type { Order } from "@tafsila/schemas";
import type { AnchorHTMLAttributes } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";
import { OrderAccountCard } from "./OrderAccountCard";
import { OrderStageTrack } from "./OrderStageTrack";
import { OrdersBoard } from "./OrdersBoard";
import { ORDER_DETAIL_DEFAULTS } from "@/features/orders/model/order-defaults";

vi.mock("@/shared/i18n", () => ({
  Link: ({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...rest} />,
}));

/**
 * Builds an order with the given fields.
 *
 * @param fields - Fields to override.
 * @returns A complete order.
 */
function order(fields: Partial<Order>): Order {
  return {
    ...ORDER_DETAIL_DEFAULTS,
    id: "o1",
    clientId: "c1",
    clientName: "هبة السيد",
    title: "عباية مطرزة",
    stage: "sewing",
    pricePiastres: 200000,
    paidPiastres: 50000,
    dueDate: null,
    notes: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...fields,
  };
}
const noop = (): void => undefined;

describe("OrdersBoard", () => {
  it("draws one column per stage with counts and a card linking to the order", () => {
    const html = renderWithIntl(
      <OrdersBoard orders={[order({}), order({ id: "o2", stage: "ready" })]} today="2026-12-12" />,
      "ar",
    );
    for (const name of [
      "بانتظار العربون",
      "القياس والباترون",
      "القص والخياطة",
      "البروفة",
      "جاهز",
      "تم التسليم",
    ]) {
      expect(html).toContain(name);
    }
    expect(html).toContain('href="/orders/o1"');
    expect(html).toContain("عباية مطرزة");
  });

  it("marks an overdue order late and a settled order paid", () => {
    const html = renderWithIntl(
      <OrdersBoard
        orders={[order({ dueDate: "2026-12-01" }), order({ id: "o2", paidPiastres: 200000 })]}
        today="2026-12-12"
      />,
      "ar",
    );
    expect(html).toContain("متأخر");
    expect(html).toContain("مدفوع");
  });

  it("uses the stage tokens, never raw colours", () => {
    const html = renderWithIntl(<OrdersBoard orders={[order({})]} today="2026-12-12" />, "en");
    expect(html).toContain("border-t-order-sewing");
    expect(html).not.toMatch(/#[0-9a-f]{6}/i);
  });
});

describe("OrderStageTrack", () => {
  it("fills the stages up to the current one and marks it", () => {
    const html = renderWithIntl(<OrderStageTrack stage="sewing" />, "en");
    expect(html.match(/aria-current="step"/g)).toHaveLength(1);
    expect(html.match(/bg-order-/g)).toHaveLength(3);
  });
});

describe("OrderAccountCard", () => {
  it("shows price, paid and what remains, and offers to record a payment", () => {
    const html = renderWithIntl(<OrderAccountCard order={order({})} onRecordPayment={noop} />, "en");
    expect(html).toContain("EGP 2,000");
    expect(html).toContain("EGP 500");
    expect(html).toContain("EGP 1,500");
    expect(html).toContain("Record a payment");
    expect(html).toContain('aria-valuenow="25"');
  });

  it("disables the payment button when nothing is owed", () => {
    const html = renderWithIntl(
      <OrderAccountCard order={order({ paidPiastres: 200000 })} onRecordPayment={noop} />,
      "en",
    );
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Record a payment/);
  });
});

import type { OrderPayment } from "@tafsila/schemas";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/shared/i18n/testing";

import { amountState, type PaymentForm } from "./model/payment-form";
import { OrderPaymentHistory } from "./OrderPaymentHistory";
import { OrderPicker, ReceiptAndHint } from "./RecordPaymentFields";

const ORDER = { id: "o1", clientName: "Mona", title: "Abaya", pricePiastres: 120000, paidPiastres: 0 };
const PAYMENT: OrderPayment = {
  id: "p1",
  orderId: "o1",
  amountPiastres: 50000,
  method: "cash",
  paidOn: "2026-12-14",
  receivedBy: "Mona",
  note: null,
  voidedAt: null,
  voidReason: null,
  createdAt: "2026-12-14T10:00:00.000Z",
};

vi.mock("./hooks/use-order-payments", () => ({
  useOrderPayments: () => ({
    isPending: false,
    data: [PAYMENT, { ...PAYMENT, id: "p2", voidedAt: "2026-12-15T10:00:00.000Z", voidReason: "typo" }],
  }),
}));
vi.mock("./hooks/use-void-payment-action", () => ({
  useVoidPaymentAction: () => ({ pending: false, voidPayment: vi.fn() }),
}));

/**
 * A form state for the static renders.
 *
 * @param amount - Quick amount kind and typed text.
 * @param receipt - Whether the receipt is asked for.
 * @returns A form with no-op setters.
 */
function form(amount: ReturnType<typeof amountState>, receipt = false): PaymentForm {
  return {
    order: ORDER,
    amount,
    receipt,
    setReceipt: vi.fn(),
    setOrderId: vi.fn(),
  } as unknown as PaymentForm;
}

describe("ReceiptAndHint", () => {
  it("shows 'paid in full' only when the amount equals the balance", () => {
    const full = renderWithIntl(<ReceiptAndHint form={form(amountState(ORDER, "all", ""))} />, "en");
    expect(full).toContain("The order will be fully paid");
    const half = renderWithIntl(<ReceiptAndHint form={form(amountState(ORDER, "half", ""))} />, "en");
    expect(half).not.toContain("fully paid");
  });

  it("speaks Arabic", () => {
    const out = renderWithIntl(<ReceiptAndHint form={form(amountState(ORDER, "all", ""))} />, "ar");
    expect(out).toContain("الطلب مدفوع بالكامل");
  });
});

describe("OrderPicker", () => {
  it("shows the order field with the chosen order's select", () => {
    const out = renderWithIntl(
      <OrderPicker form={form(amountState(ORDER, "all", ""))} orders={[ORDER]} dir="ltr" />,
      "en",
    );
    expect(out).toContain(">Order</label>");
    expect(out).toContain('role="combobox"');
  });
});

describe("OrderPaymentHistory", () => {
  it("lists the payments with a void button on live ones, and the reason on a voided one", () => {
    const out = renderWithIntl(<OrderPaymentHistory orderId="o1" />, "en");
    expect(out).toContain("Void the payment of EGP 500");
    // the table and its card form each hold one button; the hidden one is skipped by role queries
    expect(out.match(/Void the payment of/g)).toHaveLength(2);
    expect(out).toContain("Reason: typo");
    expect(out).toContain("line-through");
    expect(out).toContain("data-voided");
    expect(out).toContain("<table");
  });

  it("hides the void button when the viewer may not void", () => {
    const out = renderWithIntl(<OrderPaymentHistory orderId="o1" canVoid={false} />, "ar");
    expect(out).not.toContain("إلغاء الدفعة بقيمة");
    expect(out).toContain("السبب: typo");
  });
});

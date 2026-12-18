import { describe, expect, it } from "vitest";
import { amountState, quickAmount, type PayableOrder } from "./payment-form";

const order: PayableOrder = {
  id: "o1",
  clientName: "Mona",
  title: "Abaya",
  pricePiastres: 100001,
  paidPiastres: 0,
};

describe("quickAmount", () => {
  it("gives the whole balance, half rounded down, and nothing for other", () => {
    expect(quickAmount("all", 100001)).toBe(100001);
    expect(quickAmount("half", 100001)).toBe(50000);
    expect(quickAmount("other", 100001)).toBeNull();
  });
});

describe("amountState", () => {
  it("fills the field from the quick choice and marks the full balance as paid in full", () => {
    expect(amountState(order, "all", "")).toMatchObject({
      text: "1000.01",
      amount: 100001,
      paidInFull: true,
    });
    expect(amountState(order, "half", "")).toMatchObject({ text: "500", amount: 50000, paidInFull: false });
  });

  it("reads the typed text, Arabic digits included", () => {
    expect(amountState(order, "other", "٢٥٠")).toMatchObject({ amount: 25000, invalid: false });
  });

  it("refuses zero, text and anything above the balance, but not an empty field", () => {
    expect(amountState(order, "other", "0").invalid).toBe(true);
    expect(amountState(order, "other", "abc").invalid).toBe(true);
    expect(amountState(order, "other", "1000.02")).toMatchObject({ invalid: true, amount: null });
    expect(amountState(order, "other", "")).toMatchObject({ invalid: false, amount: null });
  });

  it("leaves nothing to record once the order is paid", () => {
    const paid = { ...order, paidPiastres: order.pricePiastres };
    expect(amountState(paid, "all", "")).toMatchObject({ amount: null, paidInFull: false });
  });
});

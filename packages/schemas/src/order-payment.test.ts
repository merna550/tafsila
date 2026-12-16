import { describe, expect, it } from "vitest";
import { createOrderPaymentInputSchema, voidOrderPaymentInputSchema } from "./order-payment";

describe("order payment schemas", () => {
  it("accepts an amount with a method and fills nothing else", () => {
    const parsed = createOrderPaymentInputSchema.parse({ amountPiastres: 5000, method: "instapay" });
    expect(parsed).toEqual({ amountPiastres: 5000, method: "instapay" });
  });

  it.each([0, -1, 1.5, 1_000_000_001])("refuses the amount %s", (amountPiastres) => {
    expect(createOrderPaymentInputSchema.safeParse({ amountPiastres, method: "cash" }).success).toBe(false);
  });

  it("refuses an unknown method and a bad date", () => {
    expect(createOrderPaymentInputSchema.safeParse({ amountPiastres: 100, method: "card" }).success).toBe(
      false,
    );
    expect(
      createOrderPaymentInputSchema.safeParse({ amountPiastres: 100, method: "cash", paidOn: "16/12/2026" })
        .success,
    ).toBe(false);
  });

  it("needs a non-empty void reason", () => {
    expect(voidOrderPaymentInputSchema.safeParse({ reason: "  " }).success).toBe(false);
    expect(voidOrderPaymentInputSchema.parse({ reason: " typo " })).toEqual({ reason: "typo" });
  });
});

import { describe, expect, it } from "vitest";
import {
  EMPTY_ORDER_FORM,
  orderFormSchema,
  toCreateBody,
  toUpdateBody,
  type OrderFormValues,
} from "./order-form.schema";

const VALID: OrderFormValues = {
  clientId: "c1",
  title: "فستان",
  price: "1500",
  paid: "500",
  dueDate: "2026-12-30",
  notes: "",
};

describe("orderFormSchema", () => {
  it("accepts valid values", () => {
    expect(orderFormSchema.safeParse(VALID).success).toBe(true);
  });

  it("asks for a client and a title", () => {
    const result = orderFormSchema.safeParse(EMPTY_ORDER_FORM);
    const messages = result.success ? [] : result.error.issues.map((i) => i.message);
    expect(messages).toEqual(expect.arrayContaining(["clientRequired", "titleRequired"]));
  });

  it("refuses a deposit above the price on the paid field", () => {
    const result = orderFormSchema.safeParse({ ...VALID, paid: "2000" });
    expect(result.success ? [] : result.error.issues).toMatchObject([
      { path: ["paid"], message: "paidTooHigh" },
    ]);
  });

  it("refuses an amount that is not money", () => {
    expect(orderFormSchema.safeParse({ ...VALID, price: "abc" }).success).toBe(false);
  });
});

describe("request bodies", () => {
  it("converts pounds to piastres and leaves empty optional fields out when creating", () => {
    expect(toCreateBody({ ...VALID, dueDate: "" })).toEqual({
      clientId: "c1",
      title: "فستان",
      pricePiastres: 150000,
      paidPiastres: 50000,
    });
  });

  it("clears the date and notes with null when editing", () => {
    expect(toUpdateBody({ ...VALID, dueDate: "" })).toMatchObject({ dueDate: null, notes: null });
  });
});

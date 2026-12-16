import { describe, expect, it } from "vitest";
import { paymentListQuerySchema, paymentSummaryQuerySchema } from "./order-payment-reports";

describe("payment report queries", () => {
  it("defaults the paging and coerces numbers from the URL", () => {
    expect(paymentListQuerySchema.parse({})).toMatchObject({ limit: 20, offset: 0 });
    expect(paymentListQuerySchema.parse({ limit: "50", offset: "5" })).toMatchObject({
      limit: 50,
      offset: 5,
    });
  });

  it("refuses a limit above 100, an unknown method and a reversed period", () => {
    expect(paymentListQuerySchema.safeParse({ limit: "101" }).success).toBe(false);
    expect(paymentListQuerySchema.safeParse({ method: "paypal" }).success).toBe(false);
    expect(paymentListQuerySchema.safeParse({ from: "2026-12-05", to: "2026-12-01" }).success).toBe(false);
    expect(paymentSummaryQuerySchema.safeParse({ from: "2026-12-05", to: "2026-12-01" }).success).toBe(false);
  });

  it("accepts an open-ended or one-day period", () => {
    expect(paymentSummaryQuerySchema.safeParse({}).success).toBe(true);
    expect(paymentSummaryQuerySchema.safeParse({ from: "2026-12-05", to: "2026-12-05" }).success).toBe(true);
  });
});

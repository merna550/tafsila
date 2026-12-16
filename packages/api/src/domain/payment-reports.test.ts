import { ORDER_PAYMENT_METHODS } from "@tafsila/schemas";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  daysBetween,
  daysLate,
  isLatePayment,
  lastMonths,
  methodSplit,
  monthStart,
  paymentStatus,
} from "./payment-reports";

describe("paymentStatus", () => {
  it("is deposit for the first part, partial for a later part and full for the one that completes the price", () => {
    expect(paymentStatus(0, 30, 100)).toBe("deposit");
    expect(paymentStatus(30, 20, 100)).toBe("partial");
    expect(paymentStatus(50, 50, 100)).toBe("full");
    expect(paymentStatus(0, 100, 100)).toBe("full");
  });
});

describe("isLatePayment (ADR-410 point 5)", () => {
  const base = { stage: "sewing", dueDate: "2026-12-10" as string | null, remainingPiastres: 500 };
  it("is late when the due date passed", () => expect(isLatePayment(base, "2026-12-11")).toBe(true));
  it("is not late on the due date itself or before it", () => {
    expect(isLatePayment(base, "2026-12-10")).toBe(false);
    expect(isLatePayment(base, "2026-12-01")).toBe(false);
  });
  it("is late when delivered with a remainder, whatever the date", () => {
    expect(isLatePayment({ ...base, stage: "delivered", dueDate: "2027-01-01" }, "2026-12-01")).toBe(true);
    expect(isLatePayment({ ...base, stage: "delivered", dueDate: null }, "2026-12-01")).toBe(true);
  });
  it("is never late without a remainder or without a date", () => {
    expect(isLatePayment({ ...base, remainingPiastres: 0 }, "2027-01-01")).toBe(false);
    expect(isLatePayment({ ...base, dueDate: null }, "2027-01-01")).toBe(false);
  });
});

describe("days", () => {
  it("counts whole days across month ends and never goes below zero for days late", () => {
    expect(daysBetween("2026-02-27", "2026-03-02")).toBe(3);
    expect(daysLate("2026-12-01", "2026-12-16")).toBe(15);
    expect(daysLate("2026-12-20", "2026-12-16")).toBe(0);
    expect(daysLate(null, "2026-12-16")).toBe(0);
  });
});

describe("months", () => {
  it("goes back across a year end", () => {
    expect(monthStart("2026-02-15", 3)).toBe("2025-11-01");
    expect(lastMonths("2026-02-15", 6)).toEqual([
      "2025-09",
      "2025-10",
      "2025-11",
      "2025-12",
      "2026-01",
      "2026-02",
    ]);
  });
});

describe("methodSplit", () => {
  it("is all zero when nothing was collected", () => {
    expect(Object.values(methodSplit({}))).toEqual([0, 0, 0, 0, 0]);
  });
  it("gives the largest remainder the spare percent", () => {
    expect(methodSplit({ cash: 1, instapay: 1, wallet: 1 })).toMatchObject({
      cash: 34,
      instapay: 33,
      wallet: 33,
    });
  });
  it("always adds up to 100 when something was collected (property)", () => {
    fc.assert(
      fc.property(
        fc.record(
          Object.fromEntries(
            ORDER_PAYMENT_METHODS.map((m) => [m, fc.integer({ min: 0, max: 1_000_000_000 })]),
          ),
        ),
        (amounts) => {
          const total = Object.values(amounts).reduce((a, b) => a + b, 0);
          const sum = Object.values(methodSplit(amounts)).reduce((a, b) => a + b, 0);
          expect(sum).toBe(total === 0 ? 0 : 100);
        },
      ),
    );
  });
});

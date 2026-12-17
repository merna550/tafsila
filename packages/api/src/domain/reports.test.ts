import type { ReportInclude } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import { cairoDay } from "./cairo-day";
import { buildIncome, buildStatement, formatReportNumber, monthsBetween, yearOf } from "./reports";

const ALL: ReportInclude = { orders: true, payments: true, totals: true, notes: true };

describe("report numbers", () => {
  it("pads to three digits and grows after 999", () => {
    expect(formatReportNumber(2026, 1)).toBe("2026/001");
    expect(formatReportNumber(2026, 20)).toBe("2026/020");
    expect(formatReportNumber(2026, 1000)).toBe("2026/1000");
  });

  it("takes the year from the Cairo day, not UTC", () => {
    expect(yearOf(cairoDay(new Date("2026-12-31T22:30:00Z")))).toBe(2027);
    expect(yearOf(cairoDay(new Date("2026-12-31T21:30:00Z")))).toBe(2026);
  });
});

describe("monthsBetween", () => {
  it("lists every month across a year end", () => {
    expect(monthsBetween("2026-11-20", "2027-01-05")).toEqual(["2026-11", "2026-12", "2027-01"]);
    expect(monthsBetween("2026-12-01", "2026-12-31")).toEqual(["2026-12"]);
  });
});

const ledger = {
  orders: [
    {
      id: "o1",
      number: 1001,
      title: "Dress",
      stage: "sewing" as const,
      createdOn: "2026-11-01",
      pricePiastres: 100000,
    },
    {
      id: "o2",
      number: 1002,
      title: "Skirt",
      stage: "sewing" as const,
      createdOn: "2026-12-05",
      pricePiastres: 50000,
    },
    {
      id: "o3",
      number: 1003,
      title: "Old",
      stage: "delivered" as const,
      createdOn: "2026-01-05",
      pricePiastres: 9000,
    },
  ],
  payments: [
    {
      id: "p1",
      orderId: "o1",
      paidOn: "2026-11-02",
      method: "cash" as const,
      amountPiastres: 30000,
      note: "deposit",
    },
    {
      id: "p2",
      orderId: "o1",
      paidOn: "2026-12-10",
      method: "instapay" as const,
      amountPiastres: 20000,
      note: null,
    },
    {
      id: "p3",
      orderId: "o3",
      paidOn: "2026-01-06",
      method: "cash" as const,
      amountPiastres: 9000,
      note: null,
    },
  ],
};

describe("buildStatement", () => {
  it("lists orders created or paid in the period and sums them", () => {
    const result = buildStatement(ledger, "2026-12-01", "2026-12-31", ALL);
    expect(result.orders?.map((o) => o.number)).toEqual([1001, 1002]);
    expect(result.payments?.map((p) => p.id)).toEqual(["p2"]);
    expect(result.totals).toEqual({
      pricePiastres: 150000,
      paidPiastres: 50000,
      paidInPeriodPiastres: 20000,
      remainingPiastres: 100000,
    });
  });

  it("returns null for parts that are switched off and hides notes", () => {
    const result = buildStatement(ledger, "2026-11-01", "2026-12-31", {
      orders: false,
      payments: true,
      totals: false,
      notes: false,
    });
    expect(result.orders).toBeNull();
    expect(result.totals).toBeNull();
    expect(result.payments?.every((p) => p.note === null)).toBe(true);
  });
});

describe("buildIncome", () => {
  const rows = [
    { paidOn: "2026-11-30", method: "cash" as const, amountPiastres: 1000, count: 1 },
    { paidOn: "2026-12-02", method: "cash" as const, amountPiastres: 2000, count: 2 },
    { paidOn: "2026-12-03", method: "instapay" as const, amountPiastres: 1000, count: 1 },
    { paidOn: "2027-01-02", method: "bank" as const, amountPiastres: 500, count: 1 },
  ];

  it("splits by method and month inside the period only", () => {
    const result = buildIncome(rows, "2026-12-01", "2026-12-31", ALL);
    expect(result.totals).toEqual({ collectedPiastres: 3000, paymentCount: 3 });
    expect(result.byMonth).toEqual([{ month: "2026-12", amountPiastres: 3000 }]);
    const percents = result.byMethod?.map((m) => m.percent) ?? [];
    expect(percents.reduce((a, b) => a + b, 0)).toBe(100);
    expect(result.byMethod?.find((m) => m.method === "cash")?.percent).toBe(67);
  });

  it("is all zero for an empty period", () => {
    const result = buildIncome([], "2026-12-01", "2026-12-31", ALL);
    expect(result.totals).toEqual({ collectedPiastres: 0, paymentCount: 0 });
    expect(result.byMethod?.every((m) => m.percent === 0)).toBe(true);
  });
});

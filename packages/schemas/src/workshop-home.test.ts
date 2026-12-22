import { describe, expect, it } from "vitest";
import { HOME_LATE_ROWS, workshopHomeSchema } from "./workshop-home";

/**
 * A valid body of an empty workshop.
 *
 * @returns The body.
 */
function empty() {
  return {
    collected: { thisMonthPiastres: 0, lastMonthPiastres: 0, changePercent: null },
    owed: { piastres: 0, lateCount: 0, latePiastres: 0 },
    orders: {
      open: 0,
      deliveredThisWeek: 0,
      byStage: ["waiting_deposit", "measuring", "sewing", "fitting", "ready"].map((stage) => ({
        stage,
        count: 0,
      })),
    },
    clients: { newThisMonth: 0, total: 0 },
    appointmentsToday: [],
    monthly: Array.from({ length: 6 }, (_, i) => ({ month: `2026-0${i + 1}`, collectedPiastres: 0 })),
    lateTop: [],
  };
}

describe("workshopHomeSchema", () => {
  it("accepts an empty workshop", () => {
    expect(workshopHomeSchema.safeParse(empty()).success).toBe(true);
  });

  it("accepts null money parts (a caller without the money permission)", () => {
    const body = { ...empty(), collected: null, owed: null, monthly: null, lateTop: null };
    expect(workshopHomeSchema.safeParse(body).success).toBe(true);
  });

  it("requires six months and the five open stages", () => {
    expect(workshopHomeSchema.safeParse({ ...empty(), monthly: [] }).success).toBe(false);
    const body = empty();
    body.orders.byStage.pop();
    expect(workshopHomeSchema.safeParse(body).success).toBe(false);
  });

  it("accepts at most five late rows", () => {
    const row = {
      clientName: "منى",
      orderId: "00000000-0000-4000-8000-0000000000c2",
      orderNumber: 1001,
      orderTitle: "عباية",
      remainingPiastres: 100,
      daysLate: 2,
    };
    const rows = (n: number) => ({ ...empty(), lateTop: Array.from({ length: n }, () => row) });
    expect(workshopHomeSchema.safeParse(rows(HOME_LATE_ROWS)).success).toBe(true);
    expect(workshopHomeSchema.safeParse(rows(HOME_LATE_ROWS + 1)).success).toBe(false);
  });
});

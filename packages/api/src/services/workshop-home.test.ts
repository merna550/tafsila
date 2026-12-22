import { describe, expect, it, vi } from "vitest";
import { authFor, USER_A } from "../test-support/memory-app";
import { workshopHome, type WorkshopHomeDeps } from "./workshop-home";

/**
 * Builds deps whose report repository fails the test when it is read.
 *
 * @param canSeeMoney - Whether the caller holds the money permission.
 * @returns The deps and the spy on the report reads.
 */
function deps(canSeeMoney: boolean) {
  const openOrders = vi.fn(() => Promise.resolve([]));
  const collected = vi.fn(() => Promise.resolve([]));
  const value = {
    clock: { now: () => new Date("2026-12-17T08:00:00Z") },
    orderPaymentReports: { listPayments: vi.fn(), collected, openOrders },
    workshopHome: {
      canSeeMoney: () => Promise.resolve(canSeeMoney),
      counts: () =>
        Promise.resolve({
          byStage: { waiting_deposit: 1, measuring: 0, sewing: 0, fitting: 0, ready: 0, delivered: 0 },
          deliveredThisWeek: 0,
          newClients: 1,
          totalClients: 1,
        }),
      appointmentsOn: () => Promise.resolve([]),
    },
  } as unknown as WorkshopHomeDeps;
  return { value, collected, openOrders };
}

describe("workshopHome", () => {
  it("without the money permission returns null money parts and never reads the payments", async () => {
    const { value, collected, openOrders } = deps(false);
    const home = await workshopHome(value, authFor(USER_A));
    expect(home).toMatchObject({ collected: null, owed: null, monthly: null, lateTop: null });
    expect(home.orders.open).toBe(1);
    expect(collected).not.toHaveBeenCalled();
    expect(openOrders).not.toHaveBeenCalled();
  });

  it("with the permission returns six months and zero money for an empty ledger", async () => {
    const { value } = deps(true);
    const home = await workshopHome(value, authFor(USER_A));
    expect(home.monthly).toHaveLength(6);
    expect(home.collected).toEqual({ thisMonthPiastres: 0, lastMonthPiastres: 0, changePercent: null });
    expect(home.lateTop).toEqual([]);
  });
});

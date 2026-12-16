import type { Order } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import {
  balanceOf,
  groupByStage,
  isLate,
  matchesSearch,
  parsePiastres,
  piastresToInput,
  remainingAfterDeposit,
  stageDates,
  todayText,
} from "./order-view";
import { ORDER_DETAIL_DEFAULTS } from "@/features/orders/model/order-defaults";

/**
 * Builds an order with the given fields.
 *
 * @param fields - Fields to override.
 * @returns A complete order.
 */
function order(fields: Partial<Order> = {}): Order {
  return {
    ...ORDER_DETAIL_DEFAULTS,
    id: "o1",
    clientId: "c1",
    clientName: "منى",
    title: "فستان",
    stage: "sewing",
    pricePiastres: 100000,
    paidPiastres: 40000,
    dueDate: null,
    notes: null,
    createdAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    ...fields,
  };
}

describe("parsePiastres", () => {
  it("reads pounds with Latin digits, a comma or Arabic digits", () => {
    expect(parsePiastres("1250")).toBe(125000);
    expect(parsePiastres("12,5")).toBe(1250);
    expect(parsePiastres("٣٠٠٫٥")).toBe(30050);
  });

  it("treats empty as zero and rejects text, negatives and 3 decimals", () => {
    expect(parsePiastres("  ")).toBe(0);
    expect(parsePiastres("abc")).toBeNull();
    expect(parsePiastres("-5")).toBeNull();
    expect(parsePiastres("1.234")).toBeNull();
  });

  it("round-trips through piastresToInput", () => {
    expect(parsePiastres(piastresToInput(125050))).toBe(125050);
  });
});

describe("balanceOf and isLate", () => {
  it("is price minus paid, never negative", () => {
    expect(balanceOf(order())).toBe(60000);
    expect(balanceOf(order({ paidPiastres: 999999 }))).toBe(0);
  });

  it("is late only when overdue and not delivered", () => {
    expect(isLate(order({ dueDate: "2026-12-01" }), "2026-12-12")).toBe(true);
    expect(isLate(order({ dueDate: "2026-12-12" }), "2026-12-12")).toBe(false);
    expect(isLate(order({ dueDate: "2026-12-01", stage: "delivered" }), "2026-12-12")).toBe(false);
    expect(isLate(order(), "2026-12-12")).toBe(false);
  });

  it("formats today with zero padding", () => {
    expect(todayText(new Date(2026, 0, 5))).toBe("2026-01-05");
  });
});

describe("groupByStage", () => {
  it("gives every stage a list and keeps the incoming order", () => {
    const groups = groupByStage([order({ id: "a" }), order({ id: "b" }), order({ id: "c", stage: "ready" })]);
    expect(groups.sewing.map((o) => o.id)).toEqual(["a", "b"]);
    expect(groups.ready).toHaveLength(1);
    expect(groups.waiting_deposit).toEqual([]);
  });
});

describe("remainingAfterDeposit", () => {
  it("subtracts the deposit and never goes below zero", () => {
    expect(remainingAfterDeposit("3200", "800")).toBe(240000);
    expect(remainingAfterDeposit("100", "500")).toBe(0);
  });

  it("is null until a price is typed", () => {
    expect(remainingAfterDeposit("", "100")).toBeNull();
    expect(remainingAfterDeposit("abc", "")).toBeNull();
  });
});

describe("matchesSearch", () => {
  it("matches the number with or without #, the client and the piece", () => {
    const o = order({ number: 1042, clientName: "نورا حسين", title: "فستان خطوبة" });
    expect(matchesSearch(o, "#1042")).toBe(true);
    expect(matchesSearch(o, "1042")).toBe(true);
    expect(matchesSearch(o, "نورا")).toBe(true);
    expect(matchesSearch(o, "خطوبة")).toBe(true);
    expect(matchesSearch(o, "1043")).toBe(false);
    expect(matchesSearch(o, "  ")).toBe(true);
  });
});

describe("stageDates", () => {
  it("takes the last time each stage was entered and falls back to the delivery moment", () => {
    const events = [
      { kind: "created", toStage: "waiting_deposit" as const, at: "2026-11-02T10:00:00.000Z" },
      { kind: "stage", toStage: "sewing" as const, at: "2026-11-06T10:00:00.000Z" },
      { kind: "payment", toStage: null, at: "2026-11-07T10:00:00.000Z" },
      { kind: "stage", toStage: "sewing" as const, at: "2026-11-09T10:00:00.000Z" },
    ];
    expect(stageDates(events, "2026-11-22T10:00:00.000Z")).toEqual({
      waiting_deposit: "2026-11-02T10:00:00.000Z",
      sewing: "2026-11-09T10:00:00.000Z",
      delivered: "2026-11-22T10:00:00.000Z",
    });
  });
});

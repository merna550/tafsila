import type { Client, MeasurementSet } from "@tafsila/schemas";
import { sizeM } from "@tafsila/test-fixtures";
import { describe, expect, it } from "vitest";
import {
  initialOf,
  toClientProfileView,
  toClientRow,
  toLastMeasured,
  toMeasurementSetView,
} from "./client-view";

const NOW = new Date("2026-10-12T12:00:00.000Z");
const DAY = 86_400_000;

/**
 * A client with the given summary.
 *
 * @param summary - Summary fields to override.
 * @param name - Client name.
 * @returns A client.
 */
function client(summary: Partial<Client["summary"]> = {}, name = "سلمى عادل"): Client {
  return {
    id: "00000000-0000-4000-8000-0000000000a1",
    name,
    notes: null,
    phone: null,
    area: null,
    tags: [],
    createdAt: "2026-03-05T10:00:00.000Z",
    summary: {
      measurementSetCount: 0,
      latestSizeLabel: null,
      lastMeasurementAt: null,
      ordersCount: 0,
      lastOrder: null,
      balancePiastres: 0,
      overdue: false,
      ...summary,
    },
  };
}

describe("initialOf", () => {
  it("takes the first letter of the first word and uppercases Latin names", () => {
    expect(initialOf("سلمى عادل")).toBe("س");
    expect(initialOf("  mona ali")).toBe("M");
    expect(initialOf("")).toBe("");
  });
});

describe("toClientRow", () => {
  it("carries phone, area, orders, balance and the late flag", () => {
    const summary = {
      ordersCount: 4,
      lastOrder: { id: "o1", title: "فستان", stage: "sewing" as const },
      balancePiastres: 80000,
      overdue: true,
    };
    const row = toClientRow({ ...client(summary), phone: "+201008124471", area: "مدينة نصر" }, NOW, "ar");
    expect(row).toMatchObject({
      phone: "010 0812 4471",
      area: "مدينة نصر",
      ordersCount: 4,
      lastOrder: { title: "فستان", stage: "sewing" },
      balancePiastres: 80000,
      overdue: true,
    });
  });

  it("marks the last measured as never, recent or old (more than 180 days)", () => {
    const at = (days: number): string => new Date(NOW.getTime() - days * DAY).toISOString();
    expect(toClientRow(client(), NOW, "en").lastMeasured).toEqual({ state: "never", when: "" });
    expect(toLastMeasured(at(3), NOW, "en")).toEqual({ state: "recent", when: "3 days ago" });
    expect(toLastMeasured(at(180), NOW, "en").state).toBe("recent");
    expect(toLastMeasured(at(181), NOW, "en").state).toBe("old");
  });
});

describe("toClientProfileView", () => {
  it("formats the month she was added", () => {
    expect(toClientProfileView(client(), "ar")).toMatchObject({ since: "مارس 2026", initial: "س" });
    expect(toClientProfileView(client(), "en").since).toBe("March 2026");
  });
});

describe("toMeasurementSetView", () => {
  it("keeps the label and size and says when it was saved", () => {
    const set: MeasurementSet = {
      id: "00000000-0000-4000-8000-0000000000c1",
      clientId: null,
      label: "Summer",
      sizeLabel: "S",
      measurements: sizeM,
      warnings: [],
      createdAt: new Date(NOW.getTime() - 14 * DAY).toISOString(),
    };
    expect(toMeasurementSetView(set, NOW, "en")).toEqual({
      id: set.id,
      label: "Summer",
      sizeLabel: "S",
      when: "2 weeks ago",
    });
  });
});

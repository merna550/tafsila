import { describe, expect, it } from "vitest";
import {
  clientSummarySchema,
  createClientInputSchema,
  importClientsInputSchema,
  listClientsQuerySchema,
  updateClientInputSchema,
} from "./clients";
import { pageOf } from "./pagination";
import { z } from "zod";

describe("client schemas", () => {
  it("trims the name and rejects an empty one", () => {
    expect(createClientInputSchema.parse({ name: "  منى " }).name).toBe("منى");
    expect(createClientInputSchema.safeParse({ name: "   " }).success).toBe(false);
  });

  it("requires at least one field to update, and lets notes be cleared with null", () => {
    expect(updateClientInputSchema.safeParse({}).success).toBe(false);
    expect(updateClientInputSchema.safeParse({ notes: null }).success).toBe(true);
  });

  it("coerces paging from strings and applies defaults and bounds", () => {
    expect(listClientsQuerySchema.parse({})).toEqual({ limit: 20, offset: 0 });
    expect(listClientsQuerySchema.parse({ limit: "10", offset: "5" })).toMatchObject({
      limit: 10,
      offset: 5,
    });
    expect(listClientsQuerySchema.safeParse({ limit: "101" }).success).toBe(false);
    expect(listClientsQuerySchema.safeParse({ offset: "-1" }).success).toBe(false);
  });

  it("limits tags, area and the filter, and removes duplicate tags", () => {
    const base = { name: "منى" };
    expect(createClientInputSchema.safeParse({ ...base, tags: ["a", "b", "c", "d", "e", "f"] }).success).toBe(
      false,
    );
    expect(createClientInputSchema.safeParse({ ...base, tags: ["x".repeat(31)] }).success).toBe(false);
    expect(createClientInputSchema.parse({ ...base, tags: ["VIP", " VIP ", "عروس"] }).tags).toEqual([
      "VIP",
      "عروس",
    ]);
    expect(createClientInputSchema.safeParse({ ...base, area: "x".repeat(61) }).success).toBe(false);
    expect(updateClientInputSchema.safeParse({ tags: [] }).success).toBe(true);
    expect(updateClientInputSchema.safeParse({ phone: null, area: null }).success).toBe(true);
    expect(listClientsQuerySchema.safeParse({ filter: "owes" }).success).toBe(true);
    expect(listClientsQuerySchema.safeParse({ filter: "bogus" }).success).toBe(false);
  });

  it("builds a page schema", () => {
    const page = pageOf(z.string());
    expect(page.safeParse({ items: ["a"], total: 1, limit: 20, offset: 0 }).success).toBe(true);
  });

  it("accepts an empty summary and rejects a negative count", () => {
    const empty = {
      measurementSetCount: 0,
      latestSizeLabel: null,
      lastMeasurementAt: null,
      ordersCount: 0,
      lastOrder: null,
      balancePiastres: 0,
      overdue: false,
    };
    expect(clientSummarySchema.safeParse(empty).success).toBe(true);
    expect(clientSummarySchema.safeParse({ ...empty, measurementSetCount: -1 }).success).toBe(false);
  });
});

describe("import clients body", () => {
  const row = { name: "منى", phone: "010 1234 5678" };

  it("refuses 0 rows and 501 rows, accepts 500", () => {
    expect(importClientsInputSchema.safeParse({ clients: [] }).success).toBe(false);
    expect(importClientsInputSchema.safeParse({ clients: Array(501).fill(row) }).success).toBe(false);
    expect(importClientsInputSchema.safeParse({ clients: Array(500).fill(row) }).success).toBe(true);
  });

  it("defaults dryRun to false and refuses a row without a phone", () => {
    expect(importClientsInputSchema.parse({ clients: [row] }).dryRun).toBe(false);
    expect(importClientsInputSchema.safeParse({ clients: [{ name: "منى" }] }).success).toBe(false);
  });
});

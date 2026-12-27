import { describe, expect, it } from "vitest";
import { createOrderInputSchema, listOrdersQuerySchema, updateOrderInputSchema } from "./order";

const CLIENT_ID = "00000000-0000-4000-8000-0000000000a1";
const base = { clientId: CLIENT_ID, title: "فستان" };

describe("order details schemas", () => {
  it("accepts an appointment with an offset", () => {
    const parsed = createOrderInputSchema.safeParse({
      ...base,
      nextAppointment: { at: "2026-12-20T09:00:00+02:00", kind: "fitting" },
    });
    expect(parsed.success).toBe(true);
  });

  it("refuses an appointment without an offset", () => {
    const parsed = createOrderInputSchema.safeParse({
      ...base,
      nextAppointment: { at: "2026-12-20T09:00:00", kind: "fitting" },
    });
    expect(parsed.success).toBe(false);
  });

  it("refuses an unknown appointment kind", () => {
    const parsed = createOrderInputSchema.safeParse({
      ...base,
      nextAppointment: { at: "2026-12-20T09:00:00Z", kind: "party" },
    });
    expect(parsed.success).toBe(false);
  });

  it("refuses a garment type of 61 characters", () => {
    expect(createOrderInputSchema.safeParse({ ...base, garmentType: "a".repeat(61) }).success).toBe(false);
  });

  it("accepts null to clear a link on update", () => {
    expect(updateOrderInputSchema.safeParse({ measurementSetId: null }).success).toBe(true);
  });

  it("refuses an empty search text", () => {
    expect(listOrdersQuerySchema.safeParse({ q: "" }).success).toBe(false);
    expect(listOrdersQuerySchema.safeParse({ q: "  " }).success).toBe(false);
  });

  it("accepts a Cairo day filter", () => {
    expect(listOrdersQuerySchema.safeParse({ appointmentOn: "2026-12-20" }).success).toBe(true);
    expect(listOrdersQuerySchema.safeParse({ appointmentOn: "20-12-2026" }).success).toBe(false);
  });
});

describe("order stock links", () => {
  const ITEM = "00000000-0000-4000-8000-0000000000d1";

  it("accepts an item id with its note on create", () => {
    expect(
      createOrderInputSchema.safeParse({ ...base, fabricNote: "Satin", fabricItemId: ITEM }).success,
    ).toBe(true);
  });

  it("refuses an item id without its note on create", () => {
    expect(createOrderInputSchema.safeParse({ ...base, liningItemId: ITEM }).success).toBe(false);
  });

  it("accepts null to clear a link on update", () => {
    expect(updateOrderInputSchema.safeParse({ fabricNote: null, fabricItemId: null }).success).toBe(true);
  });
});

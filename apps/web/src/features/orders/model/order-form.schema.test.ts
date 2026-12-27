import { describe, expect, it } from "vitest";
import {
  EMPTY_ORDER_FORM,
  orderFormSchema,
  toCreateBody,
  toFromChartBody,
  toUpdateBody,
  type OrderFormValues,
} from "./order-form.schema";

const VALID: OrderFormValues = {
  ...EMPTY_ORDER_FORM,
  clientId: "c1",
  title: "فستان",
  price: "1500",
  paid: "500",
  dueDate: "2026-12-30",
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

describe("new order fields", () => {
  it("sends the garment, pattern link, measurements and the fitting date as an appointment", () => {
    const body = toCreateBody({
      ...VALID,
      garmentType: "فستان سهرة",
      fabricNote: "ساتان",
      designId: "d1",
      patternVersionId: "v1",
      measurementSetId: "m1",
      fittingDate: "2026-12-20",
    });
    expect(body).toMatchObject({
      garmentType: "فستان سهرة",
      fabricNote: "ساتان",
      designId: "d1",
      patternVersionId: "v1",
      measurementSetId: "m1",
      nextAppointment: { at: "2026-12-20T12:00:00+02:00", kind: "fitting" },
    });
  });

  it("leaves empty optional fields out of a new order and clears them on an update", () => {
    expect(toCreateBody(VALID)).not.toHaveProperty("designId");
    expect(toCreateBody(VALID)).not.toHaveProperty("nextAppointment");
    expect(toUpdateBody(VALID)).toMatchObject({ designId: null, nextAppointment: null, garmentType: null });
  });

  it("wants the design and its version together", () => {
    const result = orderFormSchema.safeParse({ ...VALID, designId: "d1" });
    expect(result.success).toBe(false);
    expect(orderFormSchema.safeParse({ ...VALID, designId: "d1", patternVersionId: "v1" }).success).toBe(
      true,
    );
  });
});

describe("ready size from a chart", () => {
  const chart: OrderFormValues = { ...VALID, chartId: "ch1", chartSize: "M" };

  it("needs a size once a chart is chosen", () => {
    const result = orderFormSchema.safeParse({ ...VALID, chartId: "ch1" });
    expect(result.success ? [] : result.error.issues).toMatchObject([
      { path: ["chartSize"], message: "chartSizeRequired" },
    ]);
  });

  it("refuses a changed value that is not centimetres, or has no measurement", () => {
    for (const bad of [
      { overrideField: "waistToFloor", overrideCm: "abc" },
      { overrideField: "", overrideCm: "105" },
      { overrideField: "waist", overrideCm: "" },
    ]) {
      const result = orderFormSchema.safeParse({ ...chart, ...bad });
      expect(result.success ? [] : result.error.issues).toMatchObject([
        { path: ["overrideCm"], message: "overrideInvalid" },
      ]);
    }
  });

  it("sends the row alone, or the one change in millimetres", () => {
    expect(toFromChartBody(chart)).toEqual({ clientId: "c1", chartId: "ch1", size: "M", overrides: {} });
    expect(
      toFromChartBody({ ...chart, overrideField: "waistToFloor", overrideCm: "105,5" }).overrides,
    ).toEqual({ waistToFloor: 1055 });
  });
});

describe("stock links in the order bodies", () => {
  const ITEM = "00000000-0000-4000-8000-0000000000d1";
  const PICKED = { ...VALID, fabricNote: "Satin · Navy", fabricItemId: ITEM };

  it("sends the picked fabric item on create and on update", () => {
    expect(toCreateBody(PICKED)).toMatchObject({ fabricNote: "Satin · Navy", fabricItemId: ITEM });
    expect(toUpdateBody(PICKED)).toMatchObject({ fabricNote: "Satin · Navy", fabricItemId: ITEM });
  });

  it("sends null on update and nothing on create after the text was typed over", () => {
    const typed = { ...PICKED, fabricItemId: "" };
    expect(toUpdateBody(typed)).toMatchObject({ fabricNote: "Satin · Navy", fabricItemId: null });
    expect(toCreateBody(typed)).not.toHaveProperty("fabricItemId");
  });

  it("never sends an item id without its text", () => {
    const cleared = { ...PICKED, fabricNote: "" };
    expect(toCreateBody(cleared)).not.toHaveProperty("fabricItemId");
    expect(toUpdateBody(cleared)).toMatchObject({ fabricNote: null, fabricItemId: null });
  });
});

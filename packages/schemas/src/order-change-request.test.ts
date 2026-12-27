import { describe, expect, it } from "vitest";
import { changeRequestChangesSchema } from "./order-change-request";

const ITEM = "00000000-0000-4000-8000-0000000000d1";

describe("changeRequestChangesSchema stock links", () => {
  it("accepts a fabric item with its text", () => {
    expect(changeRequestChangesSchema.safeParse({ fabricNote: "Satin", fabricItemId: ITEM }).success).toBe(
      true,
    );
  });

  it("refuses an item id without its text", () => {
    expect(changeRequestChangesSchema.safeParse({ pricePiastres: 1, liningItemId: ITEM }).success).toBe(
      false,
    );
  });

  it("does not count an item id alone as a change", () => {
    expect(changeRequestChangesSchema.safeParse({ fabricItemId: ITEM }).success).toBe(false);
  });
});

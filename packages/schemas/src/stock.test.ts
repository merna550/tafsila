import { describe, expect, it } from "vitest";
import {
  createStockItemInputSchema,
  createStockMovementInputSchema,
  updateStockItemInputSchema,
} from "./stock";

describe("createStockMovementInputSchema", () => {
  it("accepts a purchase and a use with a positive quantity", () => {
    expect(
      createStockMovementInputSchema.safeParse({ kind: "purchase", quantity: 3000, costPiastres: 100 })
        .success,
    ).toBe(true);
    expect(createStockMovementInputSchema.safeParse({ kind: "use", quantity: 200 }).success).toBe(true);
  });
  it("refuses a zero or negative purchase or use", () => {
    expect(createStockMovementInputSchema.safeParse({ kind: "use", quantity: 0 }).success).toBe(false);
    expect(createStockMovementInputSchema.safeParse({ kind: "purchase", quantity: -5 }).success).toBe(false);
  });
  it("needs a note and a non-zero signed quantity for an adjust", () => {
    expect(createStockMovementInputSchema.safeParse({ kind: "adjust", quantity: -50 }).success).toBe(false);
    expect(createStockMovementInputSchema.safeParse({ kind: "adjust", quantity: 0, note: "x" }).success).toBe(
      false,
    );
    expect(
      createStockMovementInputSchema.safeParse({ kind: "adjust", quantity: -50, note: "Counted" }).success,
    ).toBe(true);
  });
  it("lets only a use name an order and only a purchase carry a cost", () => {
    const orderId = "00000000-0000-4000-8000-0000000000c2";
    expect(createStockMovementInputSchema.safeParse({ kind: "purchase", quantity: 1, orderId }).success).toBe(
      false,
    );
    expect(
      createStockMovementInputSchema.safeParse({ kind: "use", quantity: 1, costPiastres: 5 }).success,
    ).toBe(false);
    expect(createStockMovementInputSchema.safeParse({ kind: "use", quantity: 1, orderId }).success).toBe(
      true,
    );
  });
});

describe("stock item bodies", () => {
  it("needs kind, name and unit to create", () => {
    expect(createStockItemInputSchema.safeParse({ kind: "fabric", name: "Crepe", unit: "cm" }).success).toBe(
      true,
    );
    expect(createStockItemInputSchema.safeParse({ kind: "fabric", name: "Crepe" }).success).toBe(false);
  });
  it("refuses an empty update", () => {
    expect(updateStockItemInputSchema.safeParse({}).success).toBe(false);
    expect(updateStockItemInputSchema.safeParse({ lowAt: null }).success).toBe(true);
  });
});

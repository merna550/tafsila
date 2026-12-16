import { describe, expect, it } from "vitest";
import { buildItem, buildMovement, type ItemValues, type MovementValues } from "./stock-forms";

const ITEM: ItemValues = {
  kind: "fabric",
  name: " Satin ",
  colour: "Navy",
  unit: "cm",
  width: "150",
  cost: "320",
  location: "",
  lowAt: "1.5",
};
const MOVE: MovementValues = { quantity: "1.4", cost: "", note: "", orderId: "" };

describe("buildItem", () => {
  it("stores metres as centimetres and pounds as piastres", () => {
    const built = buildItem(ITEM);
    expect(built).toEqual({
      ok: true,
      body: {
        kind: "fabric",
        name: "Satin",
        unit: "cm",
        colour: "Navy",
        location: undefined,
        widthCm: 150,
        costPiastres: 32000,
        lowAt: 150,
      },
    });
  });
  it("counts the low level in pieces for a piece item", () => {
    const built = buildItem({ ...ITEM, unit: "piece", lowAt: "4" });
    expect(built.ok && built.body.lowAt).toBe(4);
  });
  it("names the wrong fields", () => {
    expect(buildItem({ ...ITEM, name: " ", width: "0", cost: "x", lowAt: "-1" })).toEqual({
      ok: false,
      errors: { name: "required", width: "invalid", cost: "invalid", lowAt: "invalid" },
    });
  });
});

describe("buildMovement", () => {
  it("sends a positive purchase in centimetres with its cost", () => {
    const built = buildMovement("purchase", "cm", { ...MOVE, cost: "300" }, false);
    expect(built.ok && built.body).toMatchObject({ kind: "purchase", quantity: 140, costPiastres: 30000 });
  });
  it("needs an order for a use when one is required", () => {
    expect(buildMovement("use", "cm", MOVE, true)).toEqual({ ok: false, errors: { orderId: "required" } });
    const built = buildMovement("use", "cm", { ...MOVE, orderId: "o1" }, true);
    expect(built.ok && built.body.orderId).toBe("o1");
  });
  it("takes a signed quantity and a note for an adjustment", () => {
    expect(buildMovement("adjust", "cm", { ...MOVE, quantity: "-0.5" }, false)).toEqual({
      ok: false,
      errors: { note: "required" },
    });
    const built = buildMovement("adjust", "cm", { ...MOVE, quantity: "-0.5", note: "Counted" }, false);
    expect(built.ok && built.body.quantity).toBe(-50);
  });
  it("refuses an empty, zero or fractional piece quantity", () => {
    expect(buildMovement("use", "piece", { ...MOVE, quantity: "" }, false)).toMatchObject({ ok: false });
    expect(buildMovement("use", "piece", { ...MOVE, quantity: "1.5" }, false)).toMatchObject({ ok: false });
    expect(buildMovement("adjust", "piece", { ...MOVE, quantity: "0", note: "x" }, false)).toMatchObject({
      ok: false,
    });
  });
});

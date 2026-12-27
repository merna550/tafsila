import type { Order } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import { checkChangeRequest, initialValues } from "./change-request";

const ORDER = {
  pricePiastres: 250000,
  dueDate: "2027-02-01",
  fabricNote: "Black satin",
  liningNote: null,
  patternVersionId: null,
} as Order;

describe("checkChangeRequest", () => {
  it("sends nothing while no field changed", () => {
    const check = checkChangeRequest(ORDER, { ...initialValues(ORDER), reason: "Why" });
    expect(check.hasChange).toBe(false);
    expect(check.input).toBeUndefined();
  });

  it("asks for a reason before it builds the body", () => {
    const check = checkChangeRequest(ORDER, { ...initialValues(ORDER), price: "3000" });
    expect(check.hasChange).toBe(true);
    expect(check.error).toBe("reason");
    expect(check.input).toBeUndefined();
  });

  it("sends only the fields that differ and shows the price and day difference", () => {
    const check = checkChangeRequest(ORDER, {
      ...initialValues(ORDER),
      price: "3000",
      dueDate: "2027-02-10",
      reason: "  Client asked  ",
    });
    expect(check.input).toEqual({
      reason: "Client asked",
      changes: { pricePiastres: 300000, dueDate: "2027-02-10" },
    });
    expect(check.summary.price).toEqual({ from: 250000, to: 300000 });
    expect(check.summary.due).toEqual({ from: "2027-02-01", to: "2027-02-10" });
  });

  it("flags a price that is not an amount", () => {
    expect(checkChangeRequest(ORDER, { ...initialValues(ORDER), price: "abc", reason: "x" }).error).toBe(
      "price",
    );
  });

  it("does not count a cleared text field as a change", () => {
    const check = checkChangeRequest(ORDER, { ...initialValues(ORDER), fabricNote: "", reason: "x" });
    expect(check.hasChange).toBe(false);
  });

  it("includes a new pattern version and a new fabric note", () => {
    const check = checkChangeRequest(ORDER, {
      ...initialValues(ORDER),
      fabricNote: "White satin",
      patternVersionId: "00000000-0000-4000-8000-0000000000e1",
      reason: "x",
    });
    expect(check.summary.version).toBe(true);
    expect(check.input?.changes.fabricNote).toBe("White satin");
  });

  it("sends the picked stock item together with its new text", () => {
    const ITEM = "00000000-0000-4000-8000-0000000000d1";
    const check = checkChangeRequest(ORDER, {
      ...initialValues(ORDER),
      fabricNote: "Satin · Navy",
      fabricItemId: ITEM,
      reason: "x",
    });
    expect(check.input?.changes).toMatchObject({ fabricNote: "Satin · Navy", fabricItemId: ITEM });
  });

  it("leaves the item out when the new text was typed by hand", () => {
    const check = checkChangeRequest(ORDER, { ...initialValues(ORDER), fabricNote: "White", reason: "x" });
    expect(check.input?.changes).not.toHaveProperty("fabricItemId");
  });

  it("does not count another item for the same text as a change", () => {
    const check = checkChangeRequest(ORDER, {
      ...initialValues(ORDER),
      fabricItemId: "00000000-0000-4000-8000-0000000000d2",
      reason: "x",
    });
    expect(check.hasChange).toBe(false);
  });
});

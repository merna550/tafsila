import type { Order } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import { ValidationError } from "./errors";
import { withStockLinks } from "./order-stock-link";

const ITEM = "00000000-0000-4000-8000-0000000000d1";
const OTHER = "00000000-0000-4000-8000-0000000000d2";

/** An order with a linked fabric and a typed lining. */
const current = {
  fabricNote: "Satin · Navy",
  fabricItemId: ITEM,
  liningNote: "Cotton",
  liningItemId: null,
} as Order;

describe("withStockLinks", () => {
  it("clears the link when the note changes without an id", () => {
    expect(withStockLinks(current, { fabricNote: "Crepe" })).toEqual({
      fabricNote: "Crepe",
      fabricItemId: null,
    });
  });

  it("clears the link when the note is cleared, even if an old id is sent", () => {
    expect(withStockLinks(current, { fabricNote: null })).toEqual({ fabricNote: null, fabricItemId: null });
  });

  it("leaves the link when the same note is sent again", () => {
    expect(withStockLinks(current, { fabricNote: "Satin · Navy" })).toStrictEqual({
      fabricNote: "Satin · Navy",
    });
  });

  it("leaves the links when the edit sends neither note nor id", () => {
    expect(withStockLinks(current, {})).toStrictEqual({});
  });

  it("keeps the id sent with a new note", () => {
    expect(withStockLinks(current, { fabricNote: "Crepe", fabricItemId: OTHER })).toEqual({
      fabricNote: "Crepe",
      fabricItemId: OTHER,
    });
  });

  it("refuses an id while the resulting note is empty", () => {
    expect(() => withStockLinks(current, { liningItemId: OTHER })).not.toThrow();
    expect(() => withStockLinks(current, { fabricNote: null, fabricItemId: OTHER })).toThrow(ValidationError);
  });
});

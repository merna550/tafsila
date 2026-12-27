import type { StockItem } from "@tafsila/schemas";
import { describe, expect, it } from "vitest";
import { addRowName, filterStockItems } from "./picker-options";

/**
 * A stock item for the tests.
 *
 * @param id - Item id.
 * @param name - Item name.
 * @param colour - Item colour.
 * @returns The item.
 */
const item = (id: string, name: string, colour: string | null): StockItem => ({
  id,
  kind: "fabric",
  name,
  colour,
  widthCm: null,
  unit: "cm",
  quantity: 0,
  costPiastres: null,
  location: null,
  lowAt: null,
  archivedAt: null,
  createdAt: "2026-12-01T10:00:00.000Z",
  updatedAt: "2026-12-01T10:00:00.000Z",
});

const SATIN = item("1", "Satin", "Navy");
const CREPE = item("2", "Crepe", "Black");

describe("filterStockItems", () => {
  it("finds an item by a piece of its colour", () => {
    expect(filterStockItems([SATIN, CREPE], "nav")).toEqual([SATIN]);
  });

  it("needs every word, in any order, and ignores the dot of a picked label", () => {
    expect(filterStockItems([SATIN, CREPE], "navy satin")).toEqual([SATIN]);
    expect(filterStockItems([SATIN, CREPE], "Satin · Navy")).toEqual([SATIN]);
  });

  it("returns everything for empty text", () => {
    expect(filterStockItems([SATIN, CREPE], "  ")).toEqual([SATIN, CREPE]);
  });
});

describe("addRowName", () => {
  it("offers only the add row when nothing matches, with the typed name", () => {
    expect(filterStockItems([SATIN], "xyz")).toEqual([]);
    expect(addRowName([], " xyz ")).toBe("xyz");
  });

  it("offers a plain add row for an empty stock", () => {
    expect(addRowName([], "")).toBe("");
  });

  it("offers no add row while something matches", () => {
    expect(addRowName([SATIN], "sat")).toBeNull();
  });

  it("cuts a very long text to the longest item name", () => {
    expect(addRowName([], "x".repeat(300))).toHaveLength(120);
  });
});

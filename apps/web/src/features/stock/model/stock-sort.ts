/** Sort value of the stock "remaining" column: items counted in metres and items counted in pieces never mix. */
import type { StockItem } from "@tafsila/schemas";

/** Larger than any stored quantity, so every item in pieces sorts after every item in centimetres. */
const UNIT_STEP = 1_000_000_000;

/**
 * Turns an item's remaining quantity into one comparable number, grouped by unit (cloth first, pieces after).
 *
 * @param item - The stock item.
 * @returns A number that orders by unit first and by quantity within the unit.
 * @example
 * remainingSortValue({ unit: "piece", quantity: 4 }); // 1_000_000_004
 */
export function remainingSortValue(item: Pick<StockItem, "unit" | "quantity">): number {
  return (item.unit === "cm" ? 0 : UNIT_STEP) + item.quantity;
}

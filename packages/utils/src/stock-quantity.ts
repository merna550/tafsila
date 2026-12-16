/** Stock quantities for people (SRS FR-WS-25): cloth is stored in centimetres and shown and typed in metres; a piece is a piece. */
import { toAsciiDigits } from "./phone";

/** Hundredths in one unit: centimetres in a metre, piastres in a pound. */
const HUNDRED = 100;

/** The part of an item the helpers need. */
export interface StockQuantityInput {
  readonly unit: "cm" | "piece";
  readonly quantity: number;
}

/**
 * The quantity as a person counts it: metres for cloth (stored in centimetres), whole pieces otherwise.
 *
 * @param unit - How the item is counted.
 * @param quantity - Stored quantity (centimetres or pieces).
 * @returns Metres or pieces.
 * @example
 * stockDisplayQuantity("cm", 140); // 1.4
 */
export function stockDisplayQuantity(unit: "cm" | "piece", quantity: number): number {
  return unit === "cm" ? quantity / HUNDRED : quantity;
}

/**
 * Reads a number a person typed into a stored whole number: `decimals` digits after the point are kept, so "1.4" with
 * 2 decimals is 140 (centimetres from metres, or piastres from pounds). Eastern digits and the Arabic decimal mark work.
 *
 * @param text - What was typed.
 * @param decimals - 0 for pieces, 2 for metres and pounds.
 * @returns The scaled whole number, or null when the text is empty, negative or has too many decimals.
 * @example
 * parseScaledNumber("١٫٤", 2); // 140
 */
export function parseScaledNumber(text: string, decimals: 0 | 2): number | null {
  const latin = toAsciiDigits(text.trim()).replace("٫", ".").replace(",", ".");
  const pattern = decimals === 0 ? /^\d+$/ : /^\d+(\.\d{1,2})?$/;
  if (!pattern.test(latin)) return null;
  return decimals === 0 ? Number(latin) : Math.round(Number(latin) * HUNDRED);
}

/**
 * Whether an item is low: it has a low level and holds no more than it.
 *
 * @param item - Quantity and its low level (null means never low).
 * @returns True when the item should be bought soon.
 */
export function isLowStock(
  item: Pick<StockQuantityInput, "quantity"> & { readonly lowAt: number | null },
): boolean {
  return item.lowAt !== null && item.quantity <= item.lowAt;
}

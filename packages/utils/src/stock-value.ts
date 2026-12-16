/** Stock value in piastres (SRS FR-WS-25): cloth is held in centimetres and priced per metre, other items per piece. */

/** What the value of one stock item depends on. */
export interface StockValueInput {
  readonly unit: "cm" | "piece";
  readonly quantity: number;
  readonly costPiastres: number | null;
}

/** Centimetres in a metre, the unit cloth is priced by. */
const CM_PER_METRE = 100;

/**
 * Value of one item: a piece is quantity x cost; cloth is cost per metre x centimetres / 100, rounded half up to a
 * whole piastre. An item without a cost is worth 0.
 *
 * @param item - Unit, quantity and unit cost.
 * @returns Whole piastres, never negative.
 * @example
 * stockItemValuePiastres({ unit: "cm", quantity: 250, costPiastres: 12000 }); // 30000
 */
export function stockItemValuePiastres(item: StockValueInput): number {
  if (item.costPiastres === null || item.quantity <= 0) return 0;
  if (item.unit === "piece") return item.quantity * item.costPiastres;
  return Math.floor((item.quantity * item.costPiastres + CM_PER_METRE / 2) / CM_PER_METRE);
}

/**
 * Value of a whole stock: the sum of each item's rounded value.
 *
 * @param items - The items.
 * @returns Whole piastres.
 */
export function stockValuePiastres(items: readonly StockValueInput[]): number {
  return items.reduce((sum, item) => sum + stockItemValuePiastres(item), 0);
}

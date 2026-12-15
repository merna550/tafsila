/** Order and base size of a chart whose sizes have no stored order yet (the admin's default chart). Mirrors the migration's backfill. */
import { sortSizes } from "@tafsila/utils";

/** The base size a chart starts with when it has an "M". */
export const DEFAULT_BASE_SIZE = "M";

/**
 * Orders the size labels and picks the base size: "M" when present, else the first.
 *
 * @param labels - Size labels in any order.
 * @returns The reading order and the base size.
 */
export function orderAndBase(labels: readonly string[]): { sizeOrder: string[]; baseSize: string } {
  const sizeOrder = sortSizes(labels);
  return {
    sizeOrder,
    baseSize: sizeOrder.includes(DEFAULT_BASE_SIZE) ? DEFAULT_BASE_SIZE : (sizeOrder[0] as string),
  };
}

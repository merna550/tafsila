/** The one-line name of a stock item, shown wherever it is picked or listed and written into an order's fabric note (SRS FR-WS-05). */

/** The parts of a stock item the label needs. */
export interface StockLabelParts {
  readonly name: string;
  readonly colour?: string | null;
}

/** The separator between the name and the colour (a middle dot, as the stock screens show it). */
const SEPARATOR = " · ";

/**
 * Joins a stock item's name and colour: "Satin · Navy", or "Satin" without a colour.
 *
 * @param item - The item (or anything with its name and colour).
 * @returns The label.
 */
export function stockItemLabel(item: StockLabelParts): string {
  return [item.name, item.colour].filter(Boolean).join(SEPARATOR);
}

/** What the stock picker offers for the text typed in the order form: the matching items and the "add to stock" row. */
import type { StockItem } from "@tafsila/schemas";
import { stockItemLabel } from "@tafsila/utils";

/** Longest item name the stock accepts (the add dialog starts with the typed text cut to it). */
const MAX_NAME_LENGTH = 120;

/**
 * The items whose name and colour contain every word typed, in the order given. Empty text matches everything.
 *
 * @param items - Items of the wanted kind.
 * @param text - What the person typed.
 * @returns The matching items.
 */
export function filterStockItems(items: readonly StockItem[], text: string): StockItem[] {
  const words = text
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word !== "" && word !== "·");
  return items.filter((item) => {
    const label = stockItemLabel(item).toLowerCase();
    return words.every((word) => label.includes(word));
  });
}

/**
 * What the "Add to stock" row should start the add dialog with: nothing offered while something matches.
 *
 * @param matches - The items {@link filterStockItems} found.
 * @param text - What the person typed.
 * @returns `null` for no row, "" for a plain "Add to stock", or the typed name to prefill ("Add «name» to stock").
 */
export function addRowName(matches: readonly StockItem[], text: string): string | null {
  return matches.length > 0 ? null : text.trim().slice(0, MAX_NAME_LENGTH);
}

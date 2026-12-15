/** Reads the order list search text: digits (Arabic digits and a leading `#` accepted) also match the order number. */
import { toAsciiDigits } from "@tafsila/utils";

/**
 * The order number a search text stands for.
 *
 * @param q - What the person typed, e.g. `1002`, `#1002` or `#١٠٠٢`.
 * @returns The number, or undefined when the text is not only digits.
 * @example
 * orderNumberOf("#١٠٠٢"); // 1002
 */
export function orderNumberOf(q: string): number | undefined {
  const digits = toAsciiDigits(q.trim()).replace(/^#/, "");
  return /^\d{1,9}$/.test(digits) ? Number(digits) : undefined;
}

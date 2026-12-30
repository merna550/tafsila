/** Reads the numbers of SVG attributes strictly: text that is not completely understood is refused, never half read (issue #551). */

/** One SVG number; every part after the first digits is optional, so matching never goes back over them. */
const NUMBER = /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/g;
/** What may stand between numbers. */
const SEPARATORS = /^[\s,]*$/;

/**
 * A list of numbers separated by spaces, commas or a sign.
 *
 * @param text - The attribute.
 * @returns The numbers, or null when there is anything else or a number is not finite.
 */
export function numberList(text: string): number[] | null {
  if (!SEPARATORS.test(text.replace(NUMBER, " "))) return null;
  const numbers = (text.match(NUMBER) ?? []).map(Number);
  return numbers.every(Number.isFinite) ? numbers : null;
}

/** Centimetres typed in a property field; unlike a body length, a place can be below zero. */
import { cmToMm, toAsciiDigits } from "@tafsila/utils";

/** Longest text read; longer is not a length. */
const MAX_LENGTH = 12;
/** A number such as `12`, `-3.25` or `12,5`. */
const CM = /^-?\d+(?:[.,]\d*)?$/;

/**
 * Reads a field.
 *
 * @param text - What was typed, in Western or Arabic digits.
 * @returns The length in mm, or null when it is not a number.
 */
export function parseCm(text: string): number | null {
  const cleaned = toAsciiDigits(text).replaceAll("٫", ".").replaceAll("،", ",").trim();
  if (cleaned.length > MAX_LENGTH || !CM.test(cleaned)) return null;
  return cmToMm(Number(cleaned.replace(",", ".")));
}

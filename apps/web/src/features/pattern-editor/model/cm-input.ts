/** Centimetres typed in a property field; unlike a body length, a place can be below zero. */
import { cmToMm, toAsciiDigits } from "@tafsila/utils";

/** Longest text read; longer is not a length. */
const MAX_LENGTH = 12;
/** A number such as `12`, `-3.25` or `12,5`. */
const DECIMAL = /^-?\d+(?:[.,]\d*)?$/;

/**
 * Reads a number, for example an angle.
 *
 * @param text - What was typed, in Western or Arabic digits.
 * @returns The number, or null when it is none.
 */
export function parseDecimal(text: string): number | null {
  const cleaned = toAsciiDigits(text).replaceAll("٫", ".").replaceAll("،", ",").trim();
  if (cleaned.length > MAX_LENGTH || !DECIMAL.test(cleaned)) return null;
  return Number(cleaned.replace(",", "."));
}

/**
 * Reads a length.
 *
 * @param text - What was typed, in cm.
 * @returns The length in mm, or null when it is not a number.
 */
export function parseCm(text: string): number | null {
  const cm = parseDecimal(text);
  return cm === null ? null : cmToMm(cm);
}

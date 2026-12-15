/** Unit helpers: the engine works in millimetres; the UI shows centimetres. */
import { toAsciiDigits } from "./phone";

/** Millimetres in one centimetre. */
export const MM_PER_CM = 10;

/** Base of the decimal system, used for rounding to N decimals. */
const DECIMAL_BASE = 10;

/**
 * Converts centimetres (what users type) to millimetres (what the engine uses).
 *
 * @param cm - Length in centimetres.
 * @returns Length in millimetres.
 * @example
 * cmToMm(92) // 920
 */
export function cmToMm(cm: number): number {
  return cm * MM_PER_CM;
}

/**
 * Converts millimetres to centimetres for display.
 *
 * @param mm - Length in millimetres.
 * @returns Length in centimetres.
 * @example
 * mmToCm(925) // 92.5
 */
export function mmToCm(mm: number): number {
  return mm / MM_PER_CM;
}

/**
 * Rounds a number to a fixed number of decimals without floating-point noise (e.g. 0.1 + 0.2).
 *
 * @param value - Number to round.
 * @param decimals - Digits after the decimal point (0 or more).
 * @returns The rounded number.
 * @example
 * roundTo(12.3456, 1) // 12.3
 */
export function roundTo(value: number, decimals: number): number {
  const factor = DECIMAL_BASE ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * Formats millimetres as centimetres for display: at most one decimal, no trailing ".0", Western digits.
 *
 * @param mm - Length in millimetres.
 * @returns The text, for example "92" or "92.5".
 * @example
 * formatCm(925) // "92.5"
 */
export function formatCm(mm: number): string {
  return String(roundTo(mmToCm(Math.round(mm)), 1));
}

/** Keys of `measurements.errors.*` that parsing can report. */
export type CmParseError = "notANumber" | "tooManyDecimals";

/** Result of parsing one box. */
export type CmParseResult =
  | { readonly kind: "empty" }
  | { readonly kind: "value"; readonly mm: number }
  | { readonly kind: "error"; readonly error: CmParseError };

/** A number such as `92`, `92.5` or `92,5` (digits already ASCII). */
const CM_PATTERN = /^(\d+)(?:[.,](\d*))?$/;

/** Most digits after the decimal point (a tenth of a centimetre is one millimetre). */
const MAX_DECIMALS = 1;

/**
 * Parses typed centimetres. Western and Arabic-Indic digits, "." "," and "٫" are accepted; at most one decimal.
 *
 * @param text - What the person typed.
 * @returns Empty, a value in whole millimetres, or the reason it was refused.
 * @example
 * parseCm("٩٢٫٥") // { kind: "value", mm: 925 }
 */
export function parseCm(text: string): CmParseResult {
  const cleaned = toAsciiDigits(text).replaceAll("٫", ".").replaceAll("،", ",").trim();
  if (cleaned === "") return { kind: "empty" };
  const match = CM_PATTERN.exec(cleaned);
  if (!match) return { kind: "error", error: "notANumber" };
  if ((match[2] ?? "").length > MAX_DECIMALS) return { kind: "error", error: "tooManyDecimals" };
  return {
    kind: "value",
    mm: Math.round(roundTo(cmToMm(Number(`${match[1] ?? "0"}.${match[2] || "0"}`)), 1)),
  };
}

/** Lengths as the editor prints them: centimetres with one digit, always in Western digits. */
import { mmToCm } from "@tafsila/utils";

/**
 * Writes a length.
 *
 * @param mm - The length in mm.
 * @returns Such as "14.2" or "-3.0".
 */
export function cmText(mm: number): string {
  const text = mmToCm(mm).toFixed(1);
  return text === "-0.0" ? "0.0" : text;
}

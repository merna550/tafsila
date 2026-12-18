/** Money text of the workshop: piastres in pounds, in the page language, with the currency word from `orders.money`. */
import { useLocale, useTranslations } from "next-intl";

/**
 * Formats piastres as a number of pounds in the page language (the currency word comes from messages).
 *
 * @param piastres - Whole piastres.
 * @param locale - "ar" or "en".
 * @returns For example "1,250.5".
 */
export function formatPounds(piastres: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(piastres / 100);
}

/**
 * Returns a formatter from piastres to text such as "1,250 EGP" or "١٬٢٥٠ ج.م".
 *
 * @returns The formatter.
 */
export function useMoney(): (piastres: number) => string {
  const t = useTranslations("orders");
  const locale = useLocale();
  return (piastres) => t("money", { amount: formatPounds(piastres, locale) });
}

/**
 * Turns piastres into a plain number of pounds for an input (no currency sign).
 *
 * @param piastres - Whole piastres.
 * @returns "1250" or "1250.5".
 */
export function piastresToInput(piastres: number): string {
  return String(piastres / 100);
}

/**
 * Reads what the user typed as pounds (Arabic or Latin digits, "," or "." as the decimal mark) into piastres.
 *
 * @param text - Field text; empty means zero.
 * @returns Whole piastres, or null when it is not a non-negative amount with at most two decimals.
 */
export function parsePiastres(text: string): number | null {
  const latin = text
    .trim()
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace("٫", ".")
    .replace(",", ".");
  if (latin === "") return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(latin)) return null;
  return Math.round(Number(latin) * 100);
}

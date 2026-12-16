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

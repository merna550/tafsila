/** Hook that formats piastres as money text in the page language, using the `orders.money` message for the currency. */
import { useLocale, useTranslations } from "next-intl";
import { formatPounds } from "./order-view";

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

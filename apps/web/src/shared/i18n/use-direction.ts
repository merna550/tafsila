/** Reading direction of the current page, for components that need it as a prop (menus and selects portal out of the page tree). */
import { useLocale } from "next-intl";
import { DIRECTION, type AppLocale } from "./routing";

/**
 * Returns "rtl" for Arabic and "ltr" for English.
 *
 * @returns The reading direction of the active locale.
 */
export function useDirection(): "rtl" | "ltr" {
  return DIRECTION[useLocale() as AppLocale];
}

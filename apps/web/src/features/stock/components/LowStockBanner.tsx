/** The amber banner above the list that names the items running out, so a purchase is not forgotten. */
import { stockItemLabel } from "@tafsila/utils";
import type { StockItem } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useQuantityText } from "../model/quantity-text";

/** Props for {@link LowStockBanner}. */
interface LowStockBannerProps {
  /** The items at or below their low level, fewest first. */
  readonly items: readonly StockItem[];
}

/**
 * Renders the banner, or nothing when no item is low.
 *
 * @param props - The low items.
 * @returns The banner.
 */
export function LowStockBanner({ items }: Readonly<LowStockBannerProps>): ReactElement | null {
  const t = useTranslations("stock.low");
  const quantity = useQuantityText();
  if (items.length === 0) return null;
  const names = items.map((item) => `${stockItemLabel(item)} (${quantity(item)})`).join(" · ");
  return (
    <section
      aria-label={t("label")}
      className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-order-waiting/40 bg-order-waiting-soft px-4 py-3 text-order-waiting-ink"
    >
      <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-order-waiting" />
      <strong className="text-base font-bold">{t("title", { count: items.length })}</strong>
      <span className="text-sm">{names}</span>
    </section>
  );
}

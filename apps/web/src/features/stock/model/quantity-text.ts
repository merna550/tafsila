"use client";
/** Hook that gives the stock screens their number text: a quantity in metres or pieces, in the page language. */
import { stockDisplayQuantity } from "@tafsila/utils";
import { useLocale, useTranslations } from "next-intl";

/** What the formatter needs from an item or a use. */
export interface QuantityLike {
  /** How it is counted. */
  readonly unit: "cm" | "piece";
  /** Stored quantity, centimetres or pieces (a use is negative; the text shows its size). */
  readonly quantity: number;
}

/**
 * Returns `quantity(x)`: "1.4 m" for cloth stored as 140 cm, "4 pcs" for pieces; a use shows what it took.
 *
 * @returns The formatter.
 */
export function useQuantityText(): (item: QuantityLike) => string {
  const t = useTranslations("stock.quantity");
  const locale = useLocale();
  return ({ unit, quantity }) => {
    const shown = stockDisplayQuantity(unit, Math.abs(quantity));
    if (unit === "piece") return t("pieces", { count: shown });
    const amount = new Intl.NumberFormat(locale, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 2,
    }).format(shown);
    return t("metres", { amount });
  };
}

/** "Similar pieces you priced": earlier orders of the same garment type with price, markup and month. */
import type { SimilarPrice } from "@tafsila/schemas";
import { Card } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useMoney } from "@/entities/order";

/** Props for {@link SimilarPricesCard}. */
export interface SimilarPricesCardProps {
  /** The earlier orders, newest first. */
  readonly items: readonly SimilarPrice[];
}

/**
 * The month of "YYYY-MM" written in the page language.
 *
 * @param month - A Cairo month such as "2026-09".
 * @param locale - "ar" or "en".
 * @returns For example "September".
 */
function monthName(month: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" }).format(
    new Date(`${month}-01T00:00:00Z`),
  );
}

/**
 * Renders the card, or a short note when there is nothing to compare with.
 *
 * @param props - The items.
 * @returns The card.
 */
export function SimilarPricesCard({ items }: Readonly<SimilarPricesCardProps>): ReactElement {
  const t = useTranslations("pricing.similar");
  const locale = useLocale();
  const money = useMoney();
  return (
    <Card title={t("title")}>
      {items.length === 0 ? (
        <p className="m-0 text-sm text-muted">{t("empty")}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">
          {items.map((item) => (
            <li
              key={item.orderId}
              className="flex items-center justify-between gap-3 border-b border-line py-3 last:border-b-0"
            >
              <span className="min-w-0">
                <span className="block font-semibold text-text">{item.title}</span>
                <span className="text-sm text-muted">
                  {monthName(item.month, locale)} ·{" "}
                  {item.marginPercent === null ? t("noQuote") : t("margin", { percent: item.marginPercent })}
                </span>
              </span>
              <span className="font-bold text-text">{money(item.pricePiastres)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

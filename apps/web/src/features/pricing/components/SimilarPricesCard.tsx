/** "Similar pieces you priced": earlier orders of the same garment type with price, markup and month. */
import type { SimilarPrice } from "@tafsila/schemas";
import { Card, Table, type TableColumn } from "@tafsila/ui";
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
 * Builds the columns: the piece, the month, the margin and the price.
 *
 * @returns The columns.
 */
function useColumns(): TableColumn<SimilarPrice>[] {
  const t = useTranslations("pricing.similar");
  const locale = useLocale();
  const money = useMoney();
  return [
    {
      id: "piece",
      header: t("columns.piece"),
      rowHeader: true,
      card: "title",
      cell: (item) => <span className="font-semibold text-text">{item.title}</span>,
    },
    { id: "month", header: t("columns.month"), cell: (item) => monthName(item.month, locale) },
    {
      id: "margin",
      header: t("columns.margin"),
      cell: (item) =>
        item.marginPercent === null ? t("noQuote") : t("margin", { percent: item.marginPercent }),
    },
    {
      id: "price",
      header: t("columns.price"),
      numeric: true,
      card: "badge",
      cell: (item) => <strong className="text-text">{money(item.pricePiastres)}</strong>,
    },
  ];
}

/**
 * Renders the card, or a short note when there is nothing to compare with.
 *
 * @param props - The items.
 * @returns The card.
 */
export function SimilarPricesCard({ items }: Readonly<SimilarPricesCardProps>): ReactElement {
  const t = useTranslations("pricing.similar");
  const columns = useColumns();
  return (
    <Card title={t("title")}>
      {items.length === 0 ? (
        <p className="m-0 text-sm text-muted">{t("empty")}</p>
      ) : (
        <Table
          columns={columns}
          rows={items}
          getRowKey={(item) => item.orderId}
          caption={t("caption")}
          look="plain"
          narrow="cards"
        />
      )}
    </Card>
  );
}

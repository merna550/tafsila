"use client";
/** "Collected per month": six bars (this month in the brand colour, the others soft), a value label on each bar, a text alternative and a visually hidden table. */
import type { WorkshopHome } from "@tafsila/schemas";
import { Card } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useMoney } from "@/entities/order";
import type { DateLocale } from "@/shared/format";
import { chartBars, monthName, thousandsOf, type ChartBar } from "../model/home-view";

/**
 * The same six numbers as a table that only assistive technology sees.
 *
 * @param props - The bars.
 * @param props.bars - The six bars.
 * @returns The hidden table.
 */
function ChartTable({ bars }: Readonly<{ bars: readonly ChartBar[] }>): ReactElement {
  const t = useTranslations("workshopHome.chart");
  const locale = useLocale() as DateLocale;
  const money = useMoney();
  return (
    <table className="sr-only">
      <caption>{t("title")}</caption>
      <thead>
        <tr>
          <th scope="col">{t("month")}</th>
          <th scope="col">{t("collected")}</th>
        </tr>
      </thead>
      <tbody>
        {bars.map((bar) => (
          <tr key={bar.month}>
            <th scope="row">{monthName(bar.month, locale)}</th>
            <td>{money(bar.piastres)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Props for {@link MonthlyCollectedChart}. */
interface MonthlyCollectedChartProps {
  /** The six months, oldest first. */
  readonly monthly: NonNullable<WorkshopHome["monthly"]>;
}

/**
 * Renders the card. The bars are decorative for assistive technology; the figure's label and the table carry the numbers.
 *
 * @param props - The six months.
 * @returns The card.
 */
export function MonthlyCollectedChart({ monthly }: Readonly<MonthlyCollectedChartProps>): ReactElement {
  const t = useTranslations("workshopHome.chart");
  const locale = useLocale() as DateLocale;
  const money = useMoney();
  const bars = chartBars(monthly);
  const summary = bars.map((bar) => `${monthName(bar.month, locale)}: ${money(bar.piastres)}`).join("; ");
  const allZero = bars.every((bar) => bar.piastres === 0);
  return (
    <Card
      data-testid="home-chart"
      title={
        <span className="flex flex-wrap items-baseline justify-between gap-2">
          {t("title")}
          <span className="text-sm font-normal text-muted">{t("subtitle")}</span>
        </span>
      }
    >
      <div
        role="img"
        aria-label={t("alt", { summary })}
        className="flex h-48 items-end gap-2 border-b border-line"
      >
        {bars.map((bar) => (
          <div key={bar.month} className="flex h-full flex-1 flex-col justify-end gap-1" aria-hidden="true">
            <span className="text-center text-xs text-muted">{thousandsOf(bar.piastres)}</span>
            <span
              data-testid={`bar-${bar.month}`}
              className={`block min-h-px rounded-t-md ${bar.current ? "bg-primary" : "bg-primary-soft"}`}
              style={{ height: `${String(bar.heightPercent)}%` }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="flex gap-2 pt-2">
        {bars.map((bar) => (
          <span
            key={bar.month}
            className={`flex-1 text-center text-xs ${bar.current ? "font-bold text-text" : "text-muted"}`}
          >
            {monthName(bar.month, locale)}
          </span>
        ))}
      </div>
      {allZero ? <p className="m-0 mt-2 text-sm text-muted">{t("emptyHint")}</p> : null}
      <ChartTable bars={bars} />
    </Card>
  );
}

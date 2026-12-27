"use client";
/** "Where the orders are now": one bar split by stage with the `order-*` colours, and a legend with the counts (colour is never the only cue). */
import type { WorkshopHome } from "@tafsila/schemas";
import { Card } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { STAGE_STYLES } from "@/entities/order";
import { Link } from "@/shared/i18n";

/** Props for {@link OrderStageBar}. */
interface OrderStageBarProps {
  /** Open stages with their counts, in work order. */
  readonly byStage: WorkshopHome["orders"]["byStage"];
}

/**
 * Renders the card; with no open order the bar is an empty track and the text says so.
 *
 * @param props - The stage counts.
 * @returns The card.
 */
export function OrderStageBar({ byStage }: Readonly<OrderStageBarProps>): ReactElement {
  const t = useTranslations("workshopHome.stages");
  const stages = useTranslations("orders.stages");
  const filled = byStage.filter((row) => row.count > 0);
  return (
    <Card
      data-testid="home-stages"
      title={
        <span className="flex flex-wrap items-baseline justify-between gap-2">
          {t("title")}
          <Link href="/orders" className="text-sm font-medium text-primary underline">
            {t("openBoard")}
          </Link>
        </span>
      }
    >
      <div aria-hidden="true" className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-line">
        {filled.map((row) => (
          <span
            key={row.stage}
            className={`${STAGE_STYLES[row.stage].bar} origin-start animate-grow`}
            style={{ flexGrow: row.count, flexBasis: 0 }}
          />
        ))}
      </div>
      <ul className="m-0 mt-3 flex list-none flex-wrap gap-x-5 gap-y-2 p-0 text-sm">
        {byStage.map((row) => (
          <li key={row.stage} className="flex items-center gap-2" data-testid={`stage-count-${row.stage}`}>
            <span aria-hidden="true" className={`size-2.5 rounded-full ${STAGE_STYLES[row.stage].dot}`} />
            {stages(row.stage)}
            <strong>{row.count}</strong>
          </li>
        ))}
      </ul>
    </Card>
  );
}

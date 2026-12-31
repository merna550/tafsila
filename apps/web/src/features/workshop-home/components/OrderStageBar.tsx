"use client";
/** "Where the orders are now": one tile per open stage with its `order-*` colour, the count and the stage name (colour is never the only cue). */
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
 * Renders the card with one tile per open stage.
 *
 * @param props - The stage counts.
 * @returns The card.
 */
export function OrderStageBar({ byStage }: Readonly<OrderStageBarProps>): ReactElement {
  const t = useTranslations("workshopHome.stages");
  const stages = useTranslations("orders.stages");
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
      <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-3 lg:grid-cols-5">
        {byStage.map((row) => (
          <li
            key={row.stage}
            data-testid={`stage-count-${row.stage}`}
            className={`flex flex-col gap-1 rounded-md border-t-4 p-3 ${STAGE_STYLES[row.stage].edge} ${STAGE_STYLES[row.stage].pill}`}
          >
            <strong className="text-2xl">{row.count}</strong>
            <span className="text-sm">{stages(row.stage)}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

/** The kanban board: one column per stage, each with its count, a colour rule under the heading and its cards. */
import { ORDER_STAGES, type Order } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { STAGE_STYLES } from "@/entities/order";
import { groupByStage } from "../model/order-view";
import { OrderCard } from "./OrderCard";

/** Props for {@link OrdersBoard}. */
interface OrdersBoardProps {
  /** All orders to show. */
  readonly orders: readonly Order[];
  /** Today as `YYYY-MM-DD`. */
  readonly today: string;
}

/**
 * Renders the six columns side by side, sharing the width; on a narrow screen they scroll sideways.
 *
 * @param props - Orders and today.
 * @returns The board.
 */
export function OrdersBoard({ orders, today }: Readonly<OrdersBoardProps>): ReactElement {
  const t = useTranslations("orders.stages");
  const tBoard = useTranslations("orders.board");
  const groups = groupByStage(orders);
  return (
    <div className="flex gap-4 overflow-x-auto pb-2">
      {ORDER_STAGES.map((stage) => (
        <section
          key={stage}
          aria-label={t(stage)}
          className="flex min-h-96 w-56 shrink-0 flex-col gap-3 rounded-lg bg-surface-hover p-3 lg:w-0 lg:min-w-44 lg:flex-1"
        >
          <h2 className="flex flex-col gap-2 text-sm font-bold text-text">
            <span className="flex items-center justify-between">
              {t(stage)}
              <span className="rounded-full bg-surface px-2 text-xs font-semibold text-text">
                {groups[stage].length}
              </span>
            </span>
            <span aria-hidden="true" className={`h-0.5 rounded-full ${STAGE_STYLES[stage].bar}`} />
          </h2>
          {groups[stage].length === 0 ? (
            <p className="py-3 text-center text-xs text-muted">{tBoard("empty")}</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {groups[stage].map((order, index) => (
                <OrderCard key={order.id} order={order} today={today} index={index} />
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}

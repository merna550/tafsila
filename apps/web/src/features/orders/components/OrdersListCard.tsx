/** The orders list screen: one card with a stage filter and a search box above a table (cards on a narrow container) with number, piece, client, stage, due date and what remains. */
import { ORDER_STAGES, type Order } from "@tafsila/schemas";
import { Card, Input, SearchIcon, Select, Table, useTableSort, type TableColumn } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, type ReactElement } from "react";
import { useTableDensity } from "@/shared/data-table";
import { DIRECTION, Link, type AppLocale } from "@/shared/i18n";
import { STAGE_STYLES, useMoney } from "@/entities/order";
import { balanceOf, daysUntil, formatDueDate } from "../model/order-view";
import { OrderGarmentTile } from "./OrderGarmentTile";
import type { OrdersViewState } from "../model/orders-view-state";

/** Props for {@link OrdersListCard}. */
interface OrdersListCardProps {
  /** Orders to list (already filtered). */
  readonly orders: readonly Order[];
  /** Every order, for the filter's count. */
  readonly total: readonly Order[];
  /** Today as `YYYY-MM-DD`, for the relative due date. */
  readonly today: string;
  /** The view state holding the search and the stage filter. */
  readonly state: OrdersViewState;
}

/**
 * The six stage marks of a row: filled up to the order's stage in that stage's colour.
 *
 * @param props - The stage.
 * @param props.stage - The order's stage.
 * @returns The marks.
 */
function StageMarks({ stage }: Readonly<{ stage: Order["stage"] }>): ReactElement {
  const reached = ORDER_STAGES.indexOf(stage);
  return (
    <span aria-hidden="true" className="flex gap-1">
      {ORDER_STAGES.map((item, index) => (
        <span
          key={item}
          className={`h-1.5 w-4 rounded-full ${index <= reached ? STAGE_STYLES[stage].bar : "bg-line"}`}
        />
      ))}
    </span>
  );
}

/**
 * The piece of a row: tile, linked title, and garment and fabric under it.
 *
 * @param props - The order.
 * @param props.order - The order.
 * @returns The cell content.
 */
function PieceCell({ order }: Readonly<{ order: Order }>): ReactElement {
  return (
    <span className="flex items-center gap-3">
      <OrderGarmentTile stage={order.stage} />
      <span className="flex flex-col">
        <Link href={`/orders/${order.id}`} className="font-semibold text-text">
          {order.title}
        </Link>
        <span className="text-xs text-muted">
          {[order.garmentType, order.fabricNote].filter(Boolean).join(" · ")}
        </span>
      </span>
    </span>
  );
}

/**
 * The client of a row: an avatar in the stage colours and the name.
 *
 * @param props - The order.
 * @param props.order - The order.
 * @returns The cell content.
 */
function ClientCell({ order }: Readonly<{ order: Order }>): ReactElement {
  return (
    <span className="flex items-center gap-2">
      <span
        aria-hidden="true"
        className={`flex size-7 items-center justify-center rounded-full text-xs font-semibold ${STAGE_STYLES[order.stage].pill}`}
      >
        {order.clientName.slice(0, 1)}
      </span>
      {order.clientName}
    </span>
  );
}

/**
 * Builds the table columns.
 *
 * @param today - Today as `YYYY-MM-DD`.
 * @returns The columns.
 */
function useColumns(today: string): TableColumn<Order>[] {
  const t = useTranslations("orders");
  const tStages = useTranslations("orders.stages");
  const locale = useLocale();
  const money = useMoney();
  return useMemo(
    () => [
      {
        id: "number",
        header: t("list.number"),
        sortValue: (o) => o.number,
        cell: (o) => (
          <span className="rounded-md border border-dashed border-line px-2 py-1 text-xs text-muted">
            {t("card.number", { number: o.number })}
          </span>
        ),
      },
      {
        id: "piece",
        header: t("list.piece"),
        rowHeader: true,
        card: "title",
        cell: (o) => <PieceCell order={o} />,
      },
      {
        id: "client",
        header: t("list.client"),
        sortValue: (o) => o.clientName,
        cell: (o) => <ClientCell order={o} />,
      },
      {
        id: "stage",
        header: t("list.stage"),
        card: "badge",
        cell: (o) => (
          <span className="flex flex-col gap-1.5">
            <span className={`text-sm font-semibold ${STAGE_STYLES[o.stage].ink}`}>{tStages(o.stage)}</span>
            <StageMarks stage={o.stage} />
          </span>
        ),
      },
      {
        id: "due",
        header: t("list.due"),
        sortValue: (o) => o.dueDate,
        cell: (o) => <DueCell order={o} today={today} locale={locale} />,
      },
      {
        id: "remaining",
        header: t("list.remaining"),
        numeric: true,
        sortValue: balanceOf,
        cell: (o) => <RemainingCell order={o} money={money} />,
      },
    ],
    [t, tStages, locale, money, today],
  );
}

/**
 * The due date with how far away (or late) it is underneath.
 *
 * @param props - The order, today and the language.
 * @param props.order - The order.
 * @param props.today - Today as `YYYY-MM-DD`.
 * @param props.locale - "ar" or "en".
 * @returns The cell content.
 */
function DueCell({
  order,
  today,
  locale,
}: Readonly<{ order: Order; today: string; locale: string }>): ReactElement {
  const t = useTranslations("orders");
  if (order.dueDate === null) return <span className="text-muted">{t("card.noDue")}</span>;
  const days = daysUntil(order.dueDate, today);
  const open = order.stage !== "delivered";
  let note = t("list.dueToday");
  if (days > 0) note = t("list.dueIn", { n: days });
  if (days < 0) note = t("list.dueLate", { n: -days });
  return (
    <span className="flex flex-col">
      <span className="font-semibold text-text">{formatDueDate(order.dueDate, locale)}</span>
      {open ? <span className={`text-xs ${days < 0 ? "text-late-ink" : "text-muted"}`}>{note}</span> : null}
    </span>
  );
}

/**
 * What remains to pay, with a bar of the share paid and the price.
 *
 * @param props - The order and the money formatter.
 * @param props.order - The order.
 * @param props.money - Formats piastres.
 * @returns The cell content.
 */
function RemainingCell({
  order,
  money,
}: Readonly<{ order: Order; money: (piastres: number) => string }>): ReactElement {
  const t = useTranslations("orders");
  const balance = balanceOf(order);
  const percent =
    order.pricePiastres === 0 ? 0 : Math.round((order.paidPiastres / order.pricePiastres) * 100);
  return (
    <span className="flex min-w-28 flex-col gap-1">
      <span className={`font-bold ${balance === 0 ? "text-success" : "text-text"}`}>
        {balance === 0 ? t("card.paid") : money(balance)}
      </span>
      <span aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-line">
        <span className="block h-full bg-order-delivered" style={{ width: `${String(percent)}%` }} />
      </span>
      <span className="text-xs text-muted">{t("list.ofTotal", { amount: money(order.pricePiastres) })}</span>
    </span>
  );
}

/**
 * Renders the orders as a card with a filter, a search box and a table.
 *
 * @param props - The orders, today and the view state.
 * @returns The card, with a short note when nothing matches.
 */
export function OrdersListCard({ orders, total, today, state }: Readonly<OrdersListCardProps>): ReactElement {
  const t = useTranslations("orders.list");
  const tStages = useTranslations("orders.stages");
  const locale = useLocale();
  const dir = DIRECTION[locale as AppLocale];
  const columns = useColumns(today);
  const { sort, sortedRows } = useTableSort(columns, orders, locale);
  const [density] = useTableDensity();
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-3">
        <Select
          dir={dir}
          aria-label={t("stageFilter")}
          value={state.stage}
          onValueChange={(value) => state.setStage(value as typeof state.stage)}
          options={[
            { value: "all", label: t("allStages", { count: total.length }) },
            ...ORDER_STAGES.map((stage) => ({ value: stage, label: tStages(stage) })),
          ]}
        />
        <div className="relative max-w-sm flex-1">
          <SearchIcon className="pointer-events-none absolute inset-y-0 my-auto size-4 text-muted start-3" />
          <Input
            type="search"
            aria-label={t("search")}
            placeholder={t("search")}
            value={state.query}
            onChange={(event) => state.setQuery(event.target.value)}
            className="ps-9"
          />
        </div>
      </div>
      {orders.length === 0 ? (
        <p className="text-sm text-muted">{t("none")}</p>
      ) : (
        <Table
          columns={columns}
          rows={sortedRows}
          getRowKey={(o) => o.id}
          caption={t("caption")}
          narrow="cards"
          density={density}
          sort={sort}
          footer={
            <p className="text-sm text-muted">
              {t("showing", { count: orders.length, total: total.length })}
            </p>
          }
        />
      )}
    </Card>
  );
}

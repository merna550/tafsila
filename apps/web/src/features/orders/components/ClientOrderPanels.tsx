/** Panels of one client's orders for her profile: account card, latest orders, and the payments table. */
import type { Order } from "@tafsila/schemas";
import { Card, Table, type TableColumn } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, type ReactElement } from "react";
import { STAGE_STYLES, useMoney } from "@/entities/order";
import { useTableDensity } from "@/shared/data-table";
import { Link } from "@/shared/i18n";
import { balanceOf, formatDueDate } from "../model/order-view";

/** Orders shown in the overview card. */
const RECENT_COUNT = 4;

/** Props shared by the panels. */
interface OrdersProps {
  /** The client's orders, newest first. */
  readonly orders: readonly Order[];
}

/**
 * Her account as a row of figures for the profile header: paid, remaining now, average order and order count.
 *
 * @param props - Her orders.
 * @returns The figures.
 */
export function ClientAccountCard({ orders }: Readonly<OrdersProps>): ReactElement {
  const t = useTranslations("clients.profile.account");
  const money = useMoney();
  const paid = orders.reduce((sum, order) => sum + order.paidPiastres, 0);
  const remaining = orders.reduce((sum, order) => sum + balanceOf(order), 0);
  const average =
    orders.length === 0 ? 0 : Math.round(orders.reduce((s, o) => s + o.pricePiastres, 0) / orders.length);
  const figures = [
    { key: "paid", value: money(paid) },
    { key: "remaining", value: money(remaining) },
    { key: "average", value: money(average) },
    { key: "orders", value: String(orders.length) },
  ] as const;
  return (
    <dl className="grid grid-cols-2 gap-4 border-t border-dashed border-line pt-4 sm:flex sm:flex-wrap sm:gap-10">
      {figures.map((figure) => (
        <div key={figure.key} className="flex flex-col gap-1">
          <dt className="text-xs text-muted">{t(figure.key)}</dt>
          <dd className="text-sm font-bold text-text">{figure.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Her latest orders as rows: piece, stage chip and due date, without table headers.
 *
 * @param props - Her orders.
 * @returns The card.
 */
export function ClientRecentOrders({ orders }: Readonly<OrdersProps>): ReactElement {
  const t = useTranslations("clients.profile.recentOrders");
  const tStages = useTranslations("orders.stages");
  const locale = useLocale();
  const all =
    orders.length > RECENT_COUNT ? (
      <Link href="/orders" className="text-sm font-semibold text-primary underline">
        {t("all")}
      </Link>
    ) : null;
  return (
    <Card title={t("title")} footer={all}>
      {orders.length === 0 ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <ul aria-label={t("caption")} className="flex flex-col divide-y divide-line">
          {orders.slice(0, RECENT_COUNT).map((order) => (
            <li key={order.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3">
              <Link href={`/orders/${order.id}`} className="font-semibold text-text hover:underline">
                {order.title}
              </Link>
              <span className="flex flex-wrap items-center gap-3 text-sm text-muted">
                {order.dueDate === null ? null : (
                  <span>{t("due", { date: formatDueDate(order.dueDate, locale) })}</span>
                )}
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STAGE_STYLES[order.stage].pill}`}
                >
                  <span
                    aria-hidden="true"
                    className={`size-1.5 rounded-full ${STAGE_STYLES[order.stage].dot}`}
                  />
                  {tStages(order.stage)}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/**
 * Builds the columns of the payments table.
 *
 * @returns The columns.
 */
function usePaymentColumns(): TableColumn<Order>[] {
  const t = useTranslations("clients.profile.payments");
  const money = useMoney();
  return useMemo(
    () => [
      {
        id: "order",
        header: t("order"),
        rowHeader: true,
        card: "title",
        cell: (o) => (
          <Link href={`/orders/${o.id}`} className="font-semibold text-primary underline">
            {o.title}
          </Link>
        ),
      },
      { id: "price", header: t("price"), numeric: true, cell: (o) => money(o.pricePiastres) },
      { id: "paid", header: t("paid"), numeric: true, cell: (o) => money(o.paidPiastres) },
      {
        id: "remaining",
        header: t("remaining"),
        numeric: true,
        card: "badge",
        cell: (o) => (
          <span className={balanceOf(o) > 0 ? "font-semibold text-order-waiting-ink" : "text-muted"}>
            {money(balanceOf(o))}
          </span>
        ),
      },
    ],
    [t, money],
  );
}

/**
 * What she paid on each order and what remains.
 *
 * @param props - Her orders.
 * @returns The table, or a note when she has no orders.
 */
export function ClientPaymentsTable({ orders }: Readonly<OrdersProps>): ReactElement {
  const t = useTranslations("clients.profile.payments");
  const columns = usePaymentColumns();
  const [density] = useTableDensity();
  if (orders.length === 0) return <p className="text-sm text-muted">{t("empty")}</p>;
  return (
    <Table
      columns={columns}
      rows={orders}
      getRowKey={(o) => o.id}
      caption={t("caption")}
      narrow="cards"
      density={density}
    />
  );
}

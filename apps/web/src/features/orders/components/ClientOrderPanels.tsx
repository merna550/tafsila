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
 * Account with her: total paid, what remains and the average order price.
 *
 * @param props - Her orders.
 * @returns The card.
 */
export function ClientAccountCard({ orders }: Readonly<OrdersProps>): ReactElement {
  const t = useTranslations("clients.profile.account");
  const money = useMoney();
  const paid = orders.reduce((sum, order) => sum + order.paidPiastres, 0);
  const remaining = orders.reduce((sum, order) => sum + balanceOf(order), 0);
  const average =
    orders.length === 0 ? 0 : Math.round(orders.reduce((s, o) => s + o.pricePiastres, 0) / orders.length);
  return (
    <Card title={t("title")}>
      <dl className="flex flex-col gap-3 text-sm">
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted">{t("paid")}</dt>
          <dd className="font-bold text-text">{money(paid)}</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted">{t("remaining")}</dt>
          <dd
            className={`rounded-full px-2.5 py-0.5 font-bold ${
              remaining > 0 ? "bg-order-waiting-soft text-order-waiting-ink" : "text-text"
            }`}
          >
            {money(remaining)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="text-muted">{t("average")}</dt>
          <dd className="font-bold text-text">{money(average)}</dd>
        </div>
      </dl>
    </Card>
  );
}

/**
 * Builds the columns of the latest orders: the piece (a link), the due date and the stage.
 *
 * @returns The columns.
 */
function useRecentColumns(): TableColumn<Order>[] {
  const t = useTranslations("clients.profile.recentOrders");
  const tStages = useTranslations("orders.stages");
  const locale = useLocale();
  return [
    {
      id: "piece",
      header: t("columns.piece"),
      rowHeader: true,
      card: "title",
      cell: (order) => (
        <Link href={`/orders/${order.id}`} className="font-semibold text-text hover:underline">
          {order.title}
        </Link>
      ),
    },
    {
      id: "due",
      header: t("columns.due"),
      cell: (order) => (order.dueDate === null ? "—" : formatDueDate(order.dueDate, locale)),
    },
    {
      id: "stage",
      header: t("columns.stage"),
      card: "badge",
      cell: (order) => (
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STAGE_STYLES[order.stage].pill}`}
        >
          {tStages(order.stage)}
        </span>
      ),
    },
  ];
}

/**
 * Her latest orders with stage and due date.
 *
 * @param props - Her orders.
 * @returns The card.
 */
export function ClientRecentOrders({ orders }: Readonly<OrdersProps>): ReactElement {
  const t = useTranslations("clients.profile.recentOrders");
  const columns = useRecentColumns();
  return (
    <Card title={t("title")}>
      {orders.length === 0 ? (
        <p className="text-sm text-muted">{t("empty")}</p>
      ) : (
        <Table
          columns={columns}
          rows={orders.slice(0, RECENT_COUNT)}
          getRowKey={(order) => order.id}
          caption={t("caption")}
          look="plain"
          narrow="cards"
        />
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

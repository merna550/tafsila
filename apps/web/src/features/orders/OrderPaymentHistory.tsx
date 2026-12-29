"use client";
/** The payments of one order, oldest first: date, method, amount and receiver, with a "void" button per live payment; a voided row is struck through with its reason. */
import type { OrderPayment } from "@tafsila/schemas";
import { Badge, Button, Card, Table, type TableColumn } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { useMoney } from "@/entities/order";
import { formatCairoDay, type DateLocale } from "@/shared/format";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { useOrderPayments } from "./hooks/use-order-payments";
import { useVoidPaymentAction } from "./hooks/use-void-payment-action";
import { VoidPaymentDialog } from "./VoidPaymentDialog";

/** Props for {@link OrderPaymentHistory}. */
interface OrderPaymentHistoryProps {
  /** The order. */
  readonly orderId: string;
  /** Whether the viewer may void a payment. The workshop has only its owner until the team arrives (ADR-442), so the order page passes true; the API checks it again. */
  readonly canVoid?: boolean;
}

/** The void handler and whether the void button shows. */
interface ColumnOptions {
  /** Whether to show the void button. */
  readonly canVoid: boolean;
  /** Called to void a payment. */
  readonly onVoid: (payment: OrderPayment) => void;
}

/**
 * The state of a payment and its action: "Voided" with the reason, or the void button.
 *
 * @param props - The payment and the options.
 * @returns The cell content.
 */
function ActionCell({
  payment,
  canVoid,
  onVoid,
}: Readonly<{ payment: OrderPayment } & ColumnOptions>): ReactElement | null {
  const t = useTranslations("orders.account.history");
  const money = useMoney();
  if (payment.voidedAt !== null) {
    return (
      <span className="flex flex-col items-start gap-1">
        <Badge tone="danger">{t("voided")}</Badge>
        {payment.voidReason ? (
          <span className="text-sm text-late-ink">{t("voidReason", { reason: payment.voidReason })}</span>
        ) : null}
      </span>
    );
  }
  if (!canVoid) return null;
  return (
    <Button
      variant="text"
      className="px-2"
      aria-label={t("voidFor", { amount: money(payment.amountPiastres) })}
      onClick={() => onVoid(payment)}
    >
      {t("void")}
    </Button>
  );
}

/**
 * Builds the columns: date, method, amount (struck through when voided), receiver and the action.
 *
 * @param options - Whether voiding is allowed and its handler.
 * @returns The columns.
 */
function usePaymentColumns({ canVoid, onVoid }: ColumnOptions): TableColumn<OrderPayment>[] {
  const t = useTranslations("orders.account.history");
  const tMethod = useTranslations("orders.paymentDialog.methods");
  const locale = useLocale() as DateLocale;
  const money = useMoney();
  return [
    {
      id: "date",
      header: t("columns.date"),
      rowHeader: true,
      card: "title",
      cell: (payment) => formatCairoDay(payment.paidOn, locale),
    },
    { id: "method", header: t("columns.method"), cell: (payment) => tMethod(payment.method) },
    {
      id: "amount",
      header: t("columns.amount"),
      numeric: true,
      card: "badge",
      cell: (payment) => (
        <strong
          className={payment.voidedAt === null ? "font-bold text-text" : "font-bold text-muted line-through"}
        >
          {money(payment.amountPiastres)}
        </strong>
      ),
    },
    {
      id: "receivedBy",
      header: t("columns.receivedBy"),
      cell: (payment) => payment.receivedBy,
    },
    {
      id: "action",
      header: <span className="sr-only">{t("columns.action")}</span>,
      card: "actions",
      cell: (payment) => <ActionCell payment={payment} canVoid={canVoid} onVoid={onVoid} />,
    },
  ];
}

/**
 * Renders the history card with its void dialog.
 *
 * @param props - The order id and whether voiding is allowed.
 * @returns The card.
 */
export function OrderPaymentHistory({
  orderId,
  canVoid = true,
}: Readonly<OrderPaymentHistoryProps>): ReactElement {
  const t = useTranslations("orders.account.history");
  const dir = DIRECTION[useLocale() as AppLocale];
  const payments = useOrderPayments(orderId);
  const action = useVoidPaymentAction();
  const [voiding, setVoiding] = useState<OrderPayment | null>(null);
  const items = payments.data ?? [];
  const columns = usePaymentColumns({ canVoid, onVoid: setVoiding });
  return (
    <Card title={t("title")}>
      {payments.isPending ? <p className="text-sm text-muted">{t("loading")}</p> : null}
      {!payments.isPending && items.length === 0 ? <p className="text-sm text-muted">{t("empty")}</p> : null}
      {items.length > 0 ? (
        <Table
          columns={columns}
          rows={items}
          getRowKey={(payment) => payment.id}
          caption={t("caption")}
          look="plain"
          narrow="cards"
          rowProps={(payment) => (payment.voidedAt === null ? {} : { "data-voided": true })}
        />
      ) : null}
      <VoidPaymentDialog
        payment={voiding}
        dir={dir}
        pending={action.pending}
        onClose={() => setVoiding(null)}
        onConfirm={(reason) => {
          if (voiding) void action.voidPayment(voiding, reason).then((done) => done && setVoiding(null));
        }}
      />
    </Card>
  );
}

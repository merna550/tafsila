"use client";
/** The payments of one order, oldest first: date, method, amount and receiver, with a "void" button per live payment; a voided row is struck through with its reason. */
import type { OrderPayment } from "@tafsila/schemas";
import { Badge, Button, Card } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { useMoney } from "@/entities/order";
import { formatCairoDay, type DateLocale } from "@/shared/format";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { useOrderPayments } from "../hooks/use-order-payments";
import { useVoidPaymentAction } from "../hooks/use-void-payment-action";
import { VoidPaymentDialog } from "./VoidPaymentDialog";

/** Props for {@link OrderPaymentHistory}. */
interface OrderPaymentHistoryProps {
  /** The order. */
  readonly orderId: string;
  /** Whether the viewer may void a payment. The workshop has only its owner until the team arrives (ADR-442), so the order page passes true; the API checks it again. */
  readonly canVoid?: boolean;
}

/** Props for {@link PaymentRow}. */
interface PaymentRowProps {
  /** The payment. */
  readonly payment: OrderPayment;
  /** Whether to show the void button. */
  readonly canVoid: boolean;
  /** Called to void this payment. */
  readonly onVoid: (payment: OrderPayment) => void;
}

/**
 * One payment line.
 *
 * @param props - The payment and the void handler.
 * @returns The list item.
 */
function PaymentRow({ payment, canVoid, onVoid }: Readonly<PaymentRowProps>): ReactElement {
  const t = useTranslations("orders.account.history");
  const tMethod = useTranslations("orders.paymentDialog.methods");
  const locale = useLocale() as DateLocale;
  const money = useMoney();
  const voided = payment.voidedAt !== null;
  return (
    <li
      className="flex flex-col gap-1 border-b border-line py-2 last:border-b-0"
      data-voided={voided || undefined}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted">
          {formatCairoDay(payment.paidOn, locale)} · {tMethod(payment.method)}
        </span>
        <strong className={voided ? "font-bold text-muted line-through" : "font-bold text-text"}>
          {money(payment.amountPiastres)}
        </strong>
      </div>
      <div className="flex items-center justify-between gap-2 text-sm text-muted">
        <span>{t("receivedBy", { name: payment.receivedBy })}</span>
        {voided ? <Badge tone="danger">{t("voided")}</Badge> : null}
        {!voided && canVoid ? (
          <Button
            variant="ghost"
            className="px-2"
            aria-label={t("voidFor", { amount: money(payment.amountPiastres) })}
            onClick={() => onVoid(payment)}
          >
            {t("void")}
          </Button>
        ) : null}
      </div>
      {voided && payment.voidReason ? (
        <p className="text-sm text-late-ink">{t("voidReason", { reason: payment.voidReason })}</p>
      ) : null}
    </li>
  );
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
  return (
    <Card title={t("title")}>
      {payments.isPending ? <p className="text-sm text-muted">{t("loading")}</p> : null}
      {!payments.isPending && items.length === 0 ? <p className="text-sm text-muted">{t("empty")}</p> : null}
      {items.length > 0 ? (
        <ul aria-label={t("caption")} className="flex flex-col">
          {items.map((payment) => (
            <PaymentRow key={payment.id} payment={payment} canVoid={canVoid} onVoid={setVoiding} />
          ))}
        </ul>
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

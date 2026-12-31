"use client";
/** The payments of one order, oldest first, as a compact list inside the account card: date and method, amount, and a "void" button per live payment; a voided row is struck through with its reason. */
import type { OrderPayment } from "@tafsila/schemas";
import { Badge, Button } from "@tafsila/ui";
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
 * Renders the payments as a compact list for the account card, with its void dialog.
 *
 * @param props - The order id and whether voiding is allowed.
 * @returns The list (no card of its own).
 */
export function OrderPaymentHistory({
  orderId,
  canVoid = true,
}: Readonly<OrderPaymentHistoryProps>): ReactElement {
  const t = useTranslations("orders.account.history");
  const tMethod = useTranslations("orders.paymentDialog.methods");
  const dir = DIRECTION[useLocale() as AppLocale];
  const locale = useLocale() as DateLocale;
  const money = useMoney();
  const payments = useOrderPayments(orderId);
  const action = useVoidPaymentAction();
  const [voiding, setVoiding] = useState<OrderPayment | null>(null);
  const items = payments.data ?? [];
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3 text-sm">
      {payments.isPending ? <p className="text-muted">{t("loading")}</p> : null}
      {!payments.isPending && items.length === 0 ? <p className="text-muted">{t("empty")}</p> : null}
      {items.length > 0 ? (
        <ul aria-label={t("caption")} className="flex flex-col gap-2">
          {items.map((payment) => (
            <li
              key={payment.id}
              {...(payment.voidedAt === null ? {} : { "data-voided": true })}
              className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"
            >
              <span className="text-muted">
                {formatCairoDay(payment.paidOn, locale)} · {tMethod(payment.method)}
              </span>
              <span className="flex items-center gap-2">
                <strong
                  className={
                    payment.voidedAt === null ? "font-bold text-text" : "font-bold text-muted line-through"
                  }
                >
                  {money(payment.amountPiastres)}
                </strong>
                <ActionCell payment={payment} canVoid={canVoid} onVoid={setVoiding} />
              </span>
            </li>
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
    </div>
  );
}

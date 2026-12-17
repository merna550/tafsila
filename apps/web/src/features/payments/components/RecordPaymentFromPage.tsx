"use client";
/** The "record a payment" button of the payments page: it opens the shared payment dialog with a picker of the orders that still owe, then the receipt message when asked. */
import type { Order, OrderPayment } from "@tafsila/schemas";
import { Button } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import {
  balanceOf,
  PaymentReceiptDialog,
  RecordPaymentDialog,
  useOrders,
  useRecordPaymentAction,
  type PaymentSubmission,
} from "@/features/orders";
import { DIRECTION, type AppLocale } from "@/shared/i18n";

/** A recorded payment waiting for its receipt message, with the order as it was before. */
interface ReceiptRequest {
  /** The order before the payment. */
  readonly order: Order;
  /** The stored payment. */
  readonly payment: OrderPayment;
}

/**
 * Renders the button, its dialog and the receipt dialog.
 *
 * @returns The three parts.
 */
export function RecordPaymentFromPage(): ReactElement {
  const t = useTranslations("payments");
  const dir = DIRECTION[useLocale() as AppLocale];
  const orders = useOrders();
  const action = useRecordPaymentAction();
  const [open, setOpen] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptRequest | null>(null);
  const payable = (orders.data?.items ?? []).filter((order) => balanceOf(order) > 0);
  /**
   * Records the payment, closes the dialog and opens the receipt when asked.
   *
   * @param submission - What the dialog collected.
   */
  const record = async ({ orderId, payment, receipt: wantsReceipt }: PaymentSubmission): Promise<void> => {
    const stored = await action.record(orderId, payment);
    if (stored === null) return;
    setOpen(false);
    const order = payable.find((candidate) => candidate.id === orderId);
    if (wantsReceipt && order) setReceipt({ order, payment: stored });
  };
  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        disabled={payable.length === 0}
        title={payable.length === 0 && !orders.isPending ? t("pickOrder.none") : undefined}
      >
        {t("record")}
      </Button>
      <RecordPaymentDialog
        open={open}
        onOpenChange={setOpen}
        orders={payable}
        withPicker
        onConfirm={(submission) => void record(submission)}
        pending={action.pending}
        dir={dir}
      />
      {receipt ? (
        <PaymentReceiptDialog
          order={receipt.order}
          payment={receipt.payment}
          onClose={() => setReceipt(null)}
        />
      ) : null}
    </>
  );
}

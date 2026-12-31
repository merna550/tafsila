/** Dialog to record a payment: order (when there is a choice), amount with quick choices, method, date, receiver and an optional WhatsApp receipt; it becomes one row of the order's ledger, never above the price. */
import { Button, Dialog } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useId, type ReactElement } from "react";
import { useMoney } from "@/entities/order";
import { balanceOf } from "./model/order-view";
import { usePaymentForm } from "./hooks/use-payment-form";
import type { PayableOrder, PaymentSubmission } from "./model/payment-form";
import { AmountField, MethodDateReceiver, OrderPicker, ReceiptAndHint } from "./RecordPaymentFields";

/** Props for {@link RecordPaymentDialog}. */
export interface RecordPaymentDialogProps {
  /** Whether the dialog is open. */
  readonly open: boolean;
  /** Called when it asks to open or close. */
  readonly onOpenChange: (open: boolean) => void;
  /** The orders a payment can go on; with more than one the dialog shows the picker. */
  readonly orders: readonly PayableOrder[];
  /** Shows the order picker even for one order (the payments page names the order; the order page does not). */
  readonly withPicker?: boolean;
  /** Called with the payment to record. */
  readonly onConfirm: (submission: PaymentSubmission) => void;
  /** True while saving. */
  readonly pending: boolean;
  /** Page direction. */
  readonly dir: "rtl" | "ltr";
}

/** Props for {@link PaymentFormBody}. */
type PaymentFormBodyProps = Omit<RecordPaymentDialogProps, "open">;

/**
 * The dialog with its form; it exists only while open, so every opening starts from "full remaining". The buttons sit in the footer band and submit the form by its id.
 *
 * @param props - The orders, handlers and direction.
 * @returns The dialog.
 */
function PaymentFormBody({
  orders,
  withPicker = false,
  onConfirm,
  onOpenChange,
  pending,
  dir,
}: Readonly<PaymentFormBodyProps>): ReactElement {
  const t = useTranslations("orders.paymentDialog");
  const money = useMoney();
  const formId = useId();
  const form = usePaymentForm(orders);
  const confirm = form.submission
    ? t("confirmAmount", { amount: money(form.submission.payment.amountPiastres) })
    : t("confirm");
  return (
    <Dialog
      open
      sectioned
      onOpenChange={onOpenChange}
      dir={dir}
      title={t("title")}
      description={t("subtitle", { balance: money(balanceOf(form.order)) })}
      closeLabel={t("close")}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            {t("cancel")}
          </Button>
          <Button type="submit" form={formId} disabled={pending || form.submission === null}>
            {confirm}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (form.submission) onConfirm(form.submission);
        }}
      >
        {withPicker || orders.length > 1 ? <OrderPicker form={form} orders={orders} dir={dir} /> : null}
        <AmountField form={form} />
        <MethodDateReceiver form={form} dir={dir} />
        <ReceiptAndHint form={form} />
      </form>
    </Dialog>
  );
}

/**
 * Renders the payment dialog.
 *
 * @param props - Open state, orders and handlers.
 * @returns The dialog, or nothing while closed.
 */
export function RecordPaymentDialog({
  open,
  ...rest
}: Readonly<RecordPaymentDialogProps>): ReactElement | null {
  return open && rest.orders.length > 0 ? <PaymentFormBody {...rest} /> : null;
}

/** The stage, payment and delete dialogs of an order page; the page says which one is open. */
import type { Order, OrderPayment } from "@tafsila/schemas";
import { useLocale } from "next-intl";
import { useState, type ReactElement } from "react";
import { DIRECTION, useRouter, type AppLocale } from "@/shared/i18n";
import { useOrderActions } from "./hooks/use-order-actions";
import type { PaymentSubmission } from "./hooks/use-payment-form";
import { DeleteOrderDialog } from "./components/DeleteOrderDialog";
import { PaymentReceiptDialog } from "./components/PaymentReceiptDialog";
import { RecordPaymentDialog } from "./components/RecordPaymentDialog";
import { StageChangeDialog } from "./components/StageChangeDialog";

/** Which dialog of an order page is open. */
export type OrderDialog = "edit" | "stage" | "payment" | "delete" | null;

/** Props for {@link OrderActionDialogs}. */
interface OrderActionDialogsProps {
  /** The order. */
  readonly order: Order;
  /** The open dialog, or null. */
  readonly dialog: OrderDialog;
  /** Closes the open dialog. */
  readonly onClose: () => void;
}

/**
 * Renders the three action dialogs; each closes itself when its action worked.
 *
 * @param props - The order, the open dialog and the close handler.
 * @returns The dialogs.
 */
export function OrderActionDialogs({
  order,
  dialog,
  onClose,
}: Readonly<OrderActionDialogsProps>): ReactElement {
  const dir = DIRECTION[useLocale() as AppLocale];
  const router = useRouter();
  const actions = useOrderActions(order);
  const [receipt, setReceipt] = useState<{ order: Order; payment: OrderPayment } | null>(null);
  /**
   * Runs an action and closes the dialog when it worked.
   *
   * @param run - The action.
   * @param after - Extra step after success.
   * @returns Nothing; the promise settles when done.
   */
  const finish = async (run: () => Promise<boolean>, after?: () => void): Promise<void> => {
    if (!(await run())) return;
    onClose();
    after?.();
  };
  /**
   * Records the payment, closes the dialog and, when asked, opens the receipt message (for the order as it was before).
   *
   * @param submission - What the dialog collected.
   */
  const record = async ({ payment, receipt: wantsReceipt }: PaymentSubmission): Promise<void> => {
    const stored = await actions.recordPayment(payment);
    if (stored === null) return;
    onClose();
    if (wantsReceipt) setReceipt({ order, payment: stored });
  };
  /**
   * Turns the dialog's open flag into a close call.
   *
   * @param next - The requested open state.
   */
  const change = (next: boolean): void => {
    if (!next) onClose();
  };
  return (
    <>
      <StageChangeDialog
        key={order.stage}
        open={dialog === "stage"}
        onOpenChange={change}
        current={order.stage}
        onConfirm={(stage) => void finish(() => actions.changeStage(stage))}
        pending={actions.pending}
        dir={dir}
      />
      <RecordPaymentDialog
        open={dialog === "payment"}
        onOpenChange={change}
        orders={[order]}
        onConfirm={(submission) => void record(submission)}
        pending={actions.pending}
        dir={dir}
      />
      {receipt ? (
        <PaymentReceiptDialog
          order={receipt.order}
          payment={receipt.payment}
          onClose={() => setReceipt(null)}
        />
      ) : null}
      <DeleteOrderDialog
        open={dialog === "delete"}
        onOpenChange={change}
        title={order.title}
        onConfirm={() => void finish(actions.remove, () => router.push("/orders"))}
        pending={actions.pending}
        dir={dir}
      />
    </>
  );
}

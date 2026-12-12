/** The stage, payment and delete dialogs of an order page; the page says which one is open. */
import type { Order } from "@tafsila/schemas";
import { useLocale } from "next-intl";
import type { ReactElement } from "react";
import { DIRECTION, useRouter, type AppLocale } from "@/shared/i18n";
import { useOrderActions } from "./hooks/use-order-actions";
import { balanceOf } from "./model/order-view";
import { DeleteOrderDialog } from "./components/DeleteOrderDialog";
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
        key={order.paidPiastres}
        open={dialog === "payment"}
        onOpenChange={change}
        balance={balanceOf(order)}
        onConfirm={(piastres) => void finish(() => actions.recordPayment(piastres))}
        pending={actions.pending}
        dir={dir}
      />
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

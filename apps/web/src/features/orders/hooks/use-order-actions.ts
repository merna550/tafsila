"use client";
/** Hook with the three one-click actions of an order page (change stage, record payment, delete); each toasts on success and routes failures to the shared error handler. */
import type { CreateOrderPaymentInput, Order, OrderStage } from "@tafsila/schemas";
import { useToast } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useApiErrorHandler } from "@/shared/error-display";
import { useChangeStage, useDeleteOrder, useRecordPayment } from "./use-order-mutations";

/** What the order page needs. */
export interface OrderActions {
  /** Moves the order to a stage; resolves when done (never rejects). */
  readonly changeStage: (stage: OrderStage) => Promise<boolean>;
  /** Records a payment on the order; resolves when done (never rejects). */
  readonly recordPayment: (payment: CreateOrderPaymentInput) => Promise<boolean>;
  /** Deletes the order; resolves when done (never rejects). */
  readonly remove: () => Promise<boolean>;
  /** True while any of them runs. */
  readonly pending: boolean;
}

/**
 * Prepares the actions for one order.
 *
 * @param order - The order.
 * @returns The actions and the pending flag.
 */
export function useOrderActions(order: Order): OrderActions {
  const t = useTranslations("orders.toast");
  const { showToast } = useToast();
  const handleError = useApiErrorHandler();
  const stage = useChangeStage(order.id);
  const paid = useRecordPayment(order.id);
  const del = useDeleteOrder(order.id);
  /**
   * Runs one call, toasts the success text or reports the error.
   *
   * @param run - The call.
   * @param done - Success message.
   * @returns True when it worked.
   */
  const attempt = async (run: () => Promise<unknown>, done: string): Promise<boolean> => {
    try {
      await run();
    } catch (error) {
      handleError(error, "action");
      return false;
    }
    showToast({ title: done, tone: "success" });
    return true;
  };
  return {
    changeStage: (next) => attempt(() => stage.mutateAsync(next), t("stage")),
    recordPayment: (payment) => attempt(() => paid.mutateAsync(payment), t("payment")),
    remove: () => attempt(() => del.mutateAsync(), t("deleted")),
    pending: stage.isPending || paid.isPending || del.isPending,
  };
}

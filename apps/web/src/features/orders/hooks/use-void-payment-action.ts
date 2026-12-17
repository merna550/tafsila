"use client";
/** Hook that voids a payment as a one-click action: it toasts on success and routes a failure to the shared error handler. */
import type { OrderPayment } from "@tafsila/schemas";
import { useToast } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useApiErrorHandler } from "@/shared/error-display";
import { useVoidPayment } from "./use-order-mutations";

/** What the callers of the void action get. */
export interface VoidPaymentAction {
  /** Voids the payment with a reason; resolves true when it worked (never rejects). */
  readonly voidPayment: (payment: OrderPayment, reason: string) => Promise<boolean>;
  /** True while saving. */
  readonly pending: boolean;
}

/**
 * Prepares the void action of the order's payment history.
 *
 * @returns The action and its pending flag.
 */
export function useVoidPaymentAction(): VoidPaymentAction {
  const t = useTranslations("orders.toast");
  const { showToast } = useToast();
  const handleError = useApiErrorHandler();
  const mutation = useVoidPayment();
  return {
    pending: mutation.isPending,
    voidPayment: async (payment, reason) => {
      try {
        await mutation.mutateAsync({ paymentId: payment.id, input: { reason } });
      } catch (error) {
        handleError(error, "action");
        return false;
      }
      showToast({ title: t("voided"), tone: "success" });
      return true;
    },
  };
}

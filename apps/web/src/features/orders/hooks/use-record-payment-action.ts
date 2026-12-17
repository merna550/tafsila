"use client";
/** Hook that records a payment as a one-click action: it toasts on success and routes a failure to the shared error handler. */
import type { CreateOrderPaymentInput, OrderPayment } from "@tafsila/schemas";
import { useToast } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useApiErrorHandler } from "@/shared/error-display";
import { useRecordPayment } from "./use-order-mutations";

/** What the callers of the record action get. */
export interface RecordPaymentAction {
  /** Records the payment; resolves with the stored payment, or null after a failure was reported (never rejects). */
  readonly record: (orderId: string, payment: CreateOrderPaymentInput) => Promise<OrderPayment | null>;
  /** True while saving. */
  readonly pending: boolean;
}

/**
 * Prepares the record action used by the order page and the payments page.
 *
 * @returns The action and its pending flag.
 */
export function useRecordPaymentAction(): RecordPaymentAction {
  const t = useTranslations("orders.toast");
  const { showToast } = useToast();
  const handleError = useApiErrorHandler();
  const mutation = useRecordPayment();
  return {
    pending: mutation.isPending,
    record: async (orderId, payment) => {
      try {
        const stored = await mutation.mutateAsync({ orderId, payment });
        showToast({ title: t("payment"), tone: "success" });
        return stored;
      } catch (error) {
        handleError(error, "action");
        return null;
      }
    },
  };
}

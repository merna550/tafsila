"use client";
/** Hook that turns a just-recorded payment into the target of the WhatsApp dialog: the receipt text needs the amount, the day and what is still owed. */
import type { Order, OrderPayment } from "@tafsila/schemas";
import { useLocale } from "next-intl";
import { useMoney } from "@/entities/order";
import type { WhatsAppTarget } from "@/features/whatsapp-send";
import { formatCairoDay, type DateLocale } from "@/shared/format";
import { balanceOf } from "../model/order-view";

/**
 * Builds the dialog target for a receipt.
 *
 * @param order - The order, as it was before the payment (so its balance still includes the payment).
 * @param payment - The stored payment.
 * @param phone - The client's phone in E.164, or null when unknown or still loading.
 * @returns The target; only the receipt kind is available on it.
 */
export function usePaymentReceiptTarget(
  order: Pick<Order, "id" | "clientName" | "title" | "pricePiastres" | "paidPiastres">,
  payment: Pick<OrderPayment, "amountPiastres" | "paidOn">,
  phone: string | null | undefined,
): WhatsAppTarget {
  const locale = useLocale() as DateLocale;
  const money = useMoney();
  return {
    orderId: order.id,
    clientName: order.clientName,
    phone: phone ?? null,
    piece: order.title,
    values: {
      receiptAmount: money(payment.amountPiastres),
      receiptDate: formatCairoDay(payment.paidOn, locale),
      receiptRemaining: money(Math.max(0, balanceOf(order) - payment.amountPiastres)),
    },
  };
}

"use client";
/** The WhatsApp dialog that opens after a payment was recorded with "send a receipt" checked. */
import type { Order, OrderPayment } from "@tafsila/schemas";
import type { ReactElement } from "react";
import { useClient } from "@/features/clients";
import { SendWhatsAppDialog } from "@/features/whatsapp-send";
import { usePaymentReceiptTarget } from "../hooks/use-payment-receipt-target";

/** Props for {@link PaymentReceiptDialog}. */
export interface PaymentReceiptDialogProps {
  /** The order, as it was before the payment. */
  readonly order: Pick<Order, "id" | "clientId" | "clientName" | "title" | "pricePiastres" | "paidPiastres">;
  /** The stored payment. */
  readonly payment: Pick<OrderPayment, "amountPiastres" | "paidOn">;
  /** Called when the dialog closes. */
  readonly onClose: () => void;
}

/**
 * Loads the client's phone and shows the receipt message ready to open in WhatsApp.
 *
 * @param props - The order, the payment and the close handler.
 * @returns The dialog.
 */
export function PaymentReceiptDialog({
  order,
  payment,
  onClose,
}: Readonly<PaymentReceiptDialogProps>): ReactElement {
  const client = useClient(order.clientId);
  const target = usePaymentReceiptTarget(order, payment, client.data?.phone);
  return <SendWhatsAppDialog open onClose={onClose} target={target} />;
}

"use client";
/** Buttons that open the WhatsApp dialog for an order: "send update" on the order page, "remind" for a late payment, and "message" on a client page. */
import type { Order } from "@tafsila/schemas";
import { Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { useClient } from "@/features/clients";
import { SendWhatsAppDialog } from "@/features/whatsapp-send";
import { useOrderWhatsAppTarget } from "./hooks/use-order-whatsapp-target";
import { useOrders } from "./hooks/use-orders";

/** Props for {@link OrderWhatsAppButton}. */
interface OrderWhatsAppButtonProps {
  /** The order the message is about. */
  readonly order: Order;
  /** Button text (already translated). */
  readonly label: string;
  /** Button style. */
  readonly variant?: "primary" | "secondary";
  /** Phone the caller already has; when absent the client is loaded. */
  readonly phone?: string | null;
}

/**
 * A button plus the dialog it opens, for one order.
 *
 * @param props - The order, the label and the style.
 * @returns The button and its dialog.
 */
export function OrderWhatsAppButton({
  order,
  label,
  variant = "secondary",
  phone,
}: Readonly<OrderWhatsAppButtonProps>): ReactElement {
  const [open, setOpen] = useState(false);
  const client = useClient(phone === undefined ? order.clientId : null);
  const target = useOrderWhatsAppTarget(order, phone === undefined ? client.data?.phone : phone);
  return (
    <>
      <Button variant={variant} onClick={() => setOpen(true)}>
        {label}
      </Button>
      <SendWhatsAppDialog open={open} onClose={() => setOpen(false)} target={target} />
    </>
  );
}

/**
 * "Send update" for the order page header.
 *
 * @param props - The order and the client's phone, when loaded.
 * @returns The button.
 */
export function SendUpdateButton({
  order,
  phone,
}: Readonly<{ order: Order; phone: string | null | undefined }>): ReactElement {
  const t = useTranslations("whatsapp.entry");
  return <OrderWhatsAppButton order={order} phone={phone ?? null} label={t("sendUpdate")} />;
}

/**
 * "Remind" for a late payment row (the home and payments screens place it).
 *
 * @param props - The late order.
 * @param props.order - The order with money still owed.
 * @returns The button.
 */
export function LatePaymentReminder({ order }: Readonly<{ order: Order }>): ReactElement {
  const t = useTranslations("whatsapp.entry");
  return <OrderWhatsAppButton order={order} label={t("remind")} />;
}

/**
 * The client page's message button: it writes about the client's latest order that is not delivered yet.
 *
 * @param props - The client id.
 * @param props.clientId - The client.
 * @returns The button, or a hint when the client has no open order.
 */
export function ClientMessageAction({ clientId }: Readonly<{ clientId: string }>): ReactElement | null {
  const t = useTranslations("whatsapp.entry");
  const orders = useOrders(clientId);
  if (orders.isPending) return null;
  const open = orders.data?.items.find((order) => order.stage !== "delivered");
  if (!open) return <p className="text-sm text-muted">{t("noOpenOrder")}</p>;
  return <OrderWhatsAppButton order={open} label={t("messageClient")} />;
}

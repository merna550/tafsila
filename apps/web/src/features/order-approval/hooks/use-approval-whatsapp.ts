"use client";
/** Hook that opens WhatsApp with the approval link or the reminder for an order's client. Nothing is stored or sent to the server. */
import type { Order } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import { useClient } from "@/features/clients";
import { useProfile } from "@/features/settings";
import { useWhatsAppMessage } from "@/shared/whatsapp";

/** What the buttons need. */
export interface ApprovalWhatsApp {
  /** Opens WhatsApp with the link text; the link is read once, in the click, and not kept. */
  readonly sendLink: (url: string) => void;
  /** Opens WhatsApp with the reminder (it carries no link: she already has it). */
  readonly remind: () => void;
}

/**
 * Prepares the two WhatsApp actions of the approval screen.
 *
 * @param order - The order.
 * @returns The actions.
 */
export function useApprovalWhatsApp(order: Order): ApprovalWhatsApp {
  const t = useTranslations("whatsapp.dialog");
  const render = useWhatsAppMessage();
  const profile = useProfile();
  const phone = useClient(order.clientId).data?.phone ?? null;
  const values = {
    client: order.clientName.trim().split(/\s+/)[0] ?? order.clientName,
    piece: order.title,
    workshop: profile.data?.name?.trim() || t("workshopFallback"),
  };
  /**
   * Opens WhatsApp for a prepared text, inside the click so a popup blocker allows it.
   *
   * @param href - The wa.me link.
   */
  const open = (href: string): void => {
    window.open(href, "_blank", "noopener,noreferrer");
  };
  return {
    sendLink: (url) => open(render("approvalLink", { ...values, link: url }).link(phone)),
    remind: () => open(render("approvalReminder", values).link(phone)),
  };
}

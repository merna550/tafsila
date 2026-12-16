"use client";
/** Hook that turns an order and its client's phone into the target of the WhatsApp dialog, with every value already formatted. */
import type { Order } from "@tafsila/schemas";
import { useLocale, useTranslations } from "next-intl";
import type { WhatsAppTarget } from "@/features/whatsapp-send";
import { formatCairoDate, formatCairoTime, type DateLocale } from "@/shared/format";
import { balanceOf } from "../model/order-view";
import { useMoney } from "../model/use-money";

/**
 * Builds the dialog target for an order.
 *
 * @param order - The order the message is about.
 * @param phone - The client's phone in E.164, or null when unknown or still loading.
 * @returns The target: the stage name, what is still owed and the fitting appointment when there is one.
 */
export function useOrderWhatsAppTarget(order: Order, phone: string | null | undefined): WhatsAppTarget {
  const tStages = useTranslations("orders.stages");
  const locale = useLocale() as DateLocale;
  const money = useMoney();
  const balance = balanceOf(order);
  const fitting = order.nextAppointment?.kind === "fitting" ? new Date(order.nextAppointment.at) : null;
  return {
    orderId: order.id,
    clientName: order.clientName,
    phone: phone ?? null,
    piece: order.title,
    values: {
      stage: tStages(order.stage),
      remaining: balance > 0 ? money(balance) : undefined,
      date: fitting ? formatCairoDate(fitting, locale) : undefined,
      time: fitting ? formatCairoTime(fitting, locale) : undefined,
    },
  };
}

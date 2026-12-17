"use client";
/** "Remind" for a client row: opens the WhatsApp dialog with the payment reminder for what she owes. */
import type { OutstandingResponse } from "@tafsila/schemas";
import { Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { useMoney } from "@/entities/order";
import { useClient } from "@/features/clients";
import { SendWhatsAppDialog } from "@/features/whatsapp-send";

/** One client row of the outstanding response. */
export type OutstandingRow = OutstandingResponse["items"][number];

/**
 * The button and the dialog it opens; the client (for her phone) loads only once it is pressed.
 *
 * @param props - The row.
 * @param props.row - What the client owes.
 * @returns The button and its dialog.
 */
export function OutstandingReminder({ row }: Readonly<{ row: OutstandingRow }>): ReactElement {
  const t = useTranslations("payments.outstanding");
  const money = useMoney();
  const [open, setOpen] = useState(false);
  const client = useClient(open ? row.client.id : null);
  return (
    <>
      <Button
        variant="secondary"
        aria-label={t("remindFor", { name: row.client.name })}
        onClick={() => setOpen(true)}
      >
        {t("remind")}
      </Button>
      <SendWhatsAppDialog
        open={open}
        onClose={() => setOpen(false)}
        target={{
          orderId: row.oldestLateOrder?.id ?? null,
          clientName: row.client.name,
          phone: client.data?.phone ?? null,
          piece: row.oldestLateOrder?.title ?? t("pieceFallback"),
          values: { remaining: money(row.remainingPiastres) },
        }}
      />
    </>
  );
}

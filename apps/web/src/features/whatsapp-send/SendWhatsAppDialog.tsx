"use client";
/** The WhatsApp send dialog: pick a message kind, edit the ready text, then open WhatsApp or copy it. Entry points only pass a target. */
import { Button, Dialog } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { MessageDialogBody } from "./components/MessageDialogBody";
import { useSendWhatsApp } from "./hooks/use-send-whatsapp";
import { kindOptions, type WhatsAppTarget } from "./model/target";

/** Props for {@link SendWhatsAppDialog}. */
export interface SendWhatsAppDialogProps {
  /** Whether the dialog is open. */
  readonly open: boolean;
  /** Called when it asks to close. */
  readonly onClose: () => void;
  /** Who the message is for and what it is about. */
  readonly target: WhatsAppTarget;
}

/**
 * The open dialog; it exists only while open, so every opening starts from the template.
 *
 * @param props - The target and the close handler.
 * @returns The dialog.
 */
function OpenDialog({ target, onClose }: Readonly<Omit<SendWhatsAppDialogProps, "open">>): ReactElement {
  const t = useTranslations("whatsapp.dialog");
  const dir = DIRECTION[useLocale() as AppLocale];
  const send = useSendWhatsApp(target, onClose);
  return (
    <Dialog
      open
      onOpenChange={(next) => (next ? undefined : onClose())}
      width="wide"
      dir={dir}
      title={t("title", { name: target.clientName })}
      description={
        target.phone ? (
          <span dir="ltr" className="inline-block">
            {target.phone}
          </span>
        ) : undefined
      }
      closeLabel={t("close")}
      footer={
        <>
          <Button onClick={send.open} disabled={!send.canOpen}>
            {t("open")}
          </Button>
          <Button variant="secondary" onClick={() => void send.copy()}>
            {t("copy")}
          </Button>
        </>
      }
    >
      <MessageDialogBody
        options={kindOptions(target.values)}
        kind={send.kind}
        onKind={send.selectKind}
        text={send.text}
        onText={send.edit}
        noPhone={target.phone === null}
        dir={dir}
      />
    </Dialog>
  );
}

/**
 * Renders the dialog when `open`.
 *
 * @param props - Open flag, target and close handler.
 * @returns The dialog, or nothing while closed.
 */
export function SendWhatsAppDialog({
  open,
  ...rest
}: Readonly<SendWhatsAppDialogProps>): ReactElement | null {
  return open ? <OpenDialog {...rest} /> : null;
}

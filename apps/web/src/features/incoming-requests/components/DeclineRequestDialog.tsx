/** The decline dialog: asks to confirm, and offers to also send the client a polite message on WhatsApp. Declining sends nothing by itself. */
import type { IncomingRequest } from "@tafsila/schemas";
import { Button, Dialog } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";

/** Props for {@link DeclineRequestDialog}. */
export interface DeclineRequestDialogProps {
  /** The request being declined. */
  readonly request: IncomingRequest;
  /** True while the decline is on its way. */
  readonly pending: boolean;
  /** Declines; with `true` the polite WhatsApp message opens as well. */
  readonly onConfirm: (withMessage: boolean) => void;
  /** Called when the dialog asks to close. */
  readonly onClose: () => void;
}

/**
 * Renders the dialog while a request is being declined.
 *
 * @param props - The request, the pending flag and the handlers.
 * @returns The dialog.
 */
export function DeclineRequestDialog({
  request,
  pending,
  onConfirm,
  onClose,
}: Readonly<DeclineRequestDialogProps>): ReactElement {
  const t = useTranslations("requests.decline");
  const dir = DIRECTION[useLocale() as AppLocale];
  return (
    <Dialog
      open
      onOpenChange={(next) => (next ? undefined : onClose())}
      dir={dir}
      title={t("title", { name: request.name })}
      description={t("description")}
      closeLabel={t("close")}
      footer={
        <>
          <Button variant="danger" disabled={pending} onClick={() => onConfirm(false)}>
            {t("confirm")}
          </Button>
          <Button variant="secondary" disabled={pending} onClick={() => onConfirm(true)}>
            {t("withMessage")}
          </Button>
          <Button variant="ghost" onClick={onClose}>
            {t("cancel")}
          </Button>
        </>
      }
    >
      <p className="text-base text-text">{request.piece}</p>
    </Dialog>
  );
}

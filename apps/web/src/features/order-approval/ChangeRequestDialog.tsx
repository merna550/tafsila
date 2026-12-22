/** Change after approval: price, day, fabric, lining or version, with a required reason and the difference shown before confirming. On success it shows the new link once. */
import type { Order } from "@tafsila/schemas";
import { Button, Dialog } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { useVersions } from "@/features/pattern-versions";
import { useApiErrorHandler } from "@/shared/error-display";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { useChangeRequest } from "./hooks/use-order-approval";
import { checkChangeRequest, initialValues, type ChangeRequestValues } from "./model/change-request";
import { ApprovalLinkCard } from "./components/ApprovalLinkCard";
import { ChangeRequestFields } from "./components/ChangeRequestFields";
import { ChangeSummaryList } from "./components/ChangeSummaryList";

/** Props for {@link ChangeRequestDialog}. */
export interface ChangeRequestDialogProps {
  /** Whether it is open. */
  readonly open: boolean;
  /** Asks to close. */
  readonly onClose: () => void;
  /** The order as it is now. */
  readonly order: Order;
  /** Opens WhatsApp with the new link. */
  readonly onWhatsApp: (url: string) => void;
}

/**
 * The body while it is open: it exists only then, so every opening starts from the order and forgets the last link.
 *
 * @param props - The order and the handlers.
 * @returns The dialog.
 */
function OpenDialog({
  order,
  onClose,
  onWhatsApp,
}: Readonly<Omit<ChangeRequestDialogProps, "open">>): ReactElement {
  const t = useTranslations("orderApproval.change");
  const dir = DIRECTION[useLocale() as AppLocale];
  const handleError = useApiErrorHandler();
  const versions = useVersions(order.designId ?? "");
  const send = useChangeRequest(order.id);
  const [values, setValues] = useState<ChangeRequestValues>(() => initialValues(order));
  const [tried, setTried] = useState(false);
  const check = checkChangeRequest(order, values);
  /**
   * Sends the request when the form is ready; otherwise shows what is wrong.
   */
  const confirm = (): void => {
    setTried(true);
    if (check.input) send.mutate(check.input, { onError: (error) => handleError(error) });
  };
  return (
    <Dialog
      open
      onOpenChange={(next) => (next ? undefined : onClose())}
      width="wide"
      dir={dir}
      title={t("title")}
      description={send.data ? t("newLink") : t("intro")}
      closeLabel={t("close")}
      footer={
        send.data ? null : (
          <>
            <Button onClick={confirm} disabled={send.isPending || !check.hasChange}>
              {send.isPending ? t("confirming") : t("confirm")}
            </Button>
            <Button variant="secondary" onClick={onClose}>
              {t("cancel")}
            </Button>
          </>
        )
      }
    >
      {send.data ? (
        <ApprovalLinkCard url={send.data.url} onWhatsApp={onWhatsApp} onDone={onClose} />
      ) : (
        <div className="flex flex-col gap-4">
          <ChangeRequestFields
            values={values}
            onChange={(patch) => setValues((current) => ({ ...current, ...patch }))}
            versions={versions.versions}
            error={check.error}
            showError={tried}
            dir={dir}
          />
          <ChangeSummaryList summary={check.summary} />
        </div>
      )}
    </Dialog>
  );
}

/**
 * The change-request dialog.
 *
 * @param props - Open state, the order and the handlers.
 * @returns The dialog, or nothing while closed.
 */
export function ChangeRequestDialog({
  open,
  ...rest
}: Readonly<ChangeRequestDialogProps>): ReactElement | null {
  return open ? <OpenDialog {...rest} /> : null;
}

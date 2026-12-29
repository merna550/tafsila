"use client";
/** The question when another page or device saved this drawing first (issue #575). It is on no board yet. */
import { Button, Dialog } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import type { DocumentStorage } from "../hooks/use-document-storage";

/** Props of {@link ConflictDialog}. */
interface ConflictDialogProps extends Pick<DocumentStorage, "isBusy" | "openOther" | "keepMine"> {
  /** Whether it is open. */
  readonly open: boolean;
  /** Called when it is closed without an answer. */
  readonly onOpenChange: (open: boolean) => void;
}

/**
 * Lets the user choose which of the two drawings to go on with.
 *
 * @param props - The open state and the two answers.
 * @returns The dialog.
 */
export function ConflictDialog({
  open,
  onOpenChange,
  isBusy,
  openOther,
  keepMine,
}: Readonly<ConflictDialogProps>): ReactElement {
  const t = useTranslations("patternEditor.conflict");
  const dir = DIRECTION[useLocale() as AppLocale];
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (isBusy ? undefined : onOpenChange(next))}
      dir={dir}
      title={t("title")}
      description={t("text")}
      closeLabel={t("close")}
      footer={
        <>
          <Button onClick={keepMine} disabled={isBusy} data-testid="conflict-keep-mine">
            {t("keepMine")}
          </Button>
          <Button variant="secondary" onClick={openOther} disabled={isBusy} data-testid="conflict-open-other">
            {t("openOther")}
          </Button>
        </>
      }
    >
      <ul className="flex list-disc flex-col gap-1 ps-5 text-base text-text">
        <li>{t("keepMineText")}</li>
        <li>{t("openOtherText")}</li>
      </ul>
    </Dialog>
  );
}

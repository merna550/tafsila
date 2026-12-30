"use client";
/** The question when another page or device saved this drawing first, from the board `EditorMobile` (issues #575, #550). */
import { Button, Dialog, Sheet } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { formatRelativeTime } from "@/shared/format";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import type { DocumentStorage } from "../model/document-storage";
import { MarkedTitle } from "./tool-icons";

/** Props of {@link ConflictDialog}. */
interface ConflictDialogProps extends Pick<
  DocumentStorage,
  "isBusy" | "openOther" | "keepMine" | "newerSavedAt"
> {
  /** Whether it is open. */
  readonly open: boolean;
  /** Called when it is closed without an answer. */
  readonly onOpenChange: (open: boolean) => void;
  /** Whether there is room for a dialog in the middle; else it comes up from the bottom. */
  readonly isWide: boolean;
}

/**
 * Lets the user choose which of the two drawings to go on with, or decide later.
 *
 * @param props - The open state, when the other drawing was saved, and the two answers.
 * @returns The dialog.
 */
export function ConflictDialog({
  open,
  onOpenChange,
  isBusy,
  openOther,
  keepMine,
  newerSavedAt,
  isWide,
}: Readonly<ConflictDialogProps>): ReactElement {
  const t = useTranslations("patternEditor.conflict");
  const locale = useLocale() as AppLocale;
  const when = newerSavedAt ? formatRelativeTime(new Date(newerSavedAt), new Date(), locale) : null;
  const frame = {
    open,
    onOpenChange: (next: boolean) => (isBusy ? undefined : onOpenChange(next)),
    dir: DIRECTION[locale],
    title: <MarkedTitle tone="warning">{t("title")}</MarkedTitle>,
    description: when ? t("textWhen", { when }) : t("text"),
    closeLabel: t("close"),
  };
  const body = (
    <div className="flex flex-col gap-2">
      <ul className="mb-2 flex list-disc flex-col gap-1 ps-5">
        <li>{t("openOtherText")}</li>
        <li>{t("keepMineText")}</li>
      </ul>
      <Button className="w-full" onClick={openOther} disabled={isBusy} data-testid="conflict-open-other">
        {t("openOther")}
      </Button>
      <Button
        variant="secondary"
        className="w-full"
        onClick={keepMine}
        disabled={isBusy}
        data-testid="conflict-keep-mine"
      >
        {t("keepMine")}
      </Button>
      <Button
        variant="text"
        className="w-full"
        onClick={() => onOpenChange(false)}
        disabled={isBusy}
        data-testid="conflict-later"
      >
        {t("later")}
      </Button>
    </div>
  );
  return isWide ? (
    <Dialog {...frame}>{body}</Dialog>
  ) : (
    <Sheet side="bottom" {...frame}>
      {body}
    </Sheet>
  );
}

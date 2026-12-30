"use client";
/** What the editor says about saving: a badge beside the title and a line above the canvas when something is wrong (issue #575). */
import { Badge, Button, CheckIcon } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { AppLocale } from "@/shared/i18n";
import { SAVE_TONES, type SaveProblem, type SaveStatus } from "../model/save-status";
import { AlertMark } from "./tool-icons";

/**
 * The sign of a status: a check, a turning ring, an exclamation mark or a dot.
 *
 * @param props - Component props.
 * @param props.status - The status of saving.
 * @returns A decorative sign in the colour of the badge.
 */
function StatusSign({ status }: Readonly<{ status: SaveStatus }>): ReactElement {
  if (status === "saved") return <CheckIcon className="size-3.5 shrink-0" />;
  if (status === "failed") return <AlertMark className="size-3.5" />;
  const shape =
    status === "saving"
      ? "size-3 animate-spin border-2 border-current border-t-transparent motion-reduce:animate-none"
      : "size-2 bg-current";
  return <span aria-hidden="true" className={`${shape} shrink-0 rounded-full`} />;
}

/**
 * The badge beside the title. It is short, so the title keeps its room; the status bar and the line say more.
 *
 * @param props - Component props.
 * @param props.status - The status of saving.
 * @returns The badge.
 */
export function SaveBadge({ status }: Readonly<{ status: SaveStatus }>): ReactElement {
  const t = useTranslations("patternEditor.save");
  return (
    <Badge
      tone={SAVE_TONES[status]}
      className="shrink-0 gap-1 whitespace-nowrap"
      data-testid="editor-save-status"
      data-status={status}
    >
      <StatusSign status={status} />
      {t(status === "conflict" ? "unsaved" : status)}
    </Badge>
  );
}

/** Props of {@link SaveNotice}. */
interface SaveNoticeProps {
  /** Why edits are not saved, if they are not. */
  readonly problem: SaveProblem | null;
  /** Whether another page changed the drawing, and the question about it was put off. */
  readonly isConflict: boolean;
  /** Saves again now. */
  readonly onSave: () => void;
  /** Keeps the drawing on the device. */
  readonly onDownload: () => void;
  /** Opens the question about the two drawings. */
  readonly onSettle: () => void;
}

/** Look of the line: a row, and on a narrow screen the buttons under the text. */
const LINE_CLASSES = "flex flex-col gap-x-3 px-4 py-2 text-sm text-text lg:flex-row lg:items-center";

/**
 * Says that edits are not saved and what to do. It is above the canvas, so it covers nothing and editing goes on. The
 * region is always there, so a screen reader announces the line when it comes.
 *
 * @param props - The problem and the actions.
 * @returns A status region with the line, when it applies.
 */
export function SaveNotice({
  problem,
  isConflict,
  onSave,
  onDownload,
  onSettle,
}: Readonly<SaveNoticeProps>): ReactElement {
  const t = useTranslations("patternEditor.save");
  const locale = useLocale() as AppLocale;
  const reason =
    problem === "retry" ? t("retryText") : `${problem?.localizedMessage(locale)} ${t("keptText")}`;
  return (
    <div role="status" className="shrink-0">
      {isConflict ? (
        <div className={`${LINE_CLASSES} bg-warning-soft`} data-testid="editor-banner">
          <p className="flex-1 py-1">{t("conflictText")}</p>
          <Button
            variant="secondary"
            className="self-start px-4! text-sm!"
            onClick={onSettle}
            data-testid="editor-banner-action"
          >
            {t("settle")}
          </Button>
        </div>
      ) : null}
      {problem && !isConflict ? (
        <div className={`${LINE_CLASSES} bg-danger-soft`} data-testid="editor-banner">
          <p className="flex flex-1 items-start gap-2 py-1">
            <AlertMark className="mt-0.5 size-4 text-danger" />
            <span>
              <strong className="font-semibold text-danger">{t("problemTitle")}</strong> {reason}
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              className="px-4! text-sm!"
              onClick={onSave}
              data-testid="editor-banner-action"
            >
              {t("again")}
            </Button>
            <Button
              variant="text"
              className="px-3! text-sm!"
              onClick={onDownload}
              data-testid="editor-banner-download"
            >
              {t("download")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

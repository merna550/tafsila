"use client";
/** What the editor says about saving: a badge beside the title and a line over the canvas when something is wrong (issue #575). */
import { Badge, Button } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { ApiError } from "@/shared/api";
import type { AppLocale } from "@/shared/i18n";
import { SAVE_TONES, type SaveStatus } from "../model/save-status";

/**
 * The badge beside the title. It is short, so the title keeps its room; the status bar and the line say more.
 *
 * @param props - Component props.
 * @param props.status - The status of saving.
 * @returns The badge; hidden on narrow screens, where nothing can be edited.
 */
export function SaveBadge({ status }: Readonly<{ status: SaveStatus }>): ReactElement {
  const t = useTranslations("patternEditor.save");
  const isSaving = status === "saved" || status === "saving";
  return (
    <Badge
      tone={SAVE_TONES[status]}
      className="hidden! shrink-0 whitespace-nowrap lg:inline-flex!"
      data-testid="editor-save-status"
      data-status={status}
    >
      {t(isSaving ? status : "failed")}
    </Badge>
  );
}

/** Props of {@link SaveNotice}. */
interface SaveNoticeProps {
  /** The status of saving. */
  readonly status: SaveStatus;
  /** Why the server refused the drawing. */
  readonly error: ApiError | null;
  /** Saves again now. */
  readonly onSave: () => void;
  /** Opens the question about the two drawings. */
  readonly onSettle: () => void;
}

/**
 * Says that edits are not saved and what to do. It floats over the canvas, so the drawing does not jump. The region is
 * always there, so a screen reader announces the line when it comes.
 *
 * @param props - The status, the reason and the actions.
 * @returns A status region with the line, when it applies.
 */
export function SaveNotice({ status, error, onSave, onSettle }: Readonly<SaveNoticeProps>): ReactElement {
  const t = useTranslations("patternEditor.save");
  const locale = useLocale() as AppLocale;
  const isConflict = status === "conflict";
  const texts: Partial<Record<SaveStatus, string>> = {
    retrying: t("retryingText"),
    conflict: t("conflictText"),
    failed: error?.localizedMessage(locale),
  };
  const text = texts[status];
  return (
    <div role="status" className="pointer-events-none absolute inset-x-8 top-7 flex justify-center">
      {text ? (
        <div
          className="pointer-events-auto flex items-center gap-2 rounded-md bg-warning-soft ps-4 pe-1 text-sm text-text shadow-popover"
          data-testid="editor-banner"
        >
          <p className="py-1.5">{text}</p>
          <Button
            variant="text"
            className="shrink-0 px-3! text-sm!"
            onClick={isConflict ? onSettle : onSave}
            data-testid="editor-banner-action"
          >
            {t(isConflict ? "settle" : "again")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

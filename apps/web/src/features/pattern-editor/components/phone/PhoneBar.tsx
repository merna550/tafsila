"use client";
/** The top row on a phone: the way back, the name over the save badge, undo and redo (board `EditorMobile`). */
import { Badge } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { SaveStatus } from "../../model/save-status";
import type { HistoryControls } from "../../model/types";
import { BackButton, HistoryButtons } from "../BarButtons";
import { SaveBadge } from "../SaveStatus";

/** Props of {@link PhoneBar}. */
interface PhoneBarProps {
  /** The design title with the version, or with the chosen piece. */
  readonly title: string;
  /** Whether the drawing was changed by hand. */
  readonly isEdited: boolean;
  /** How saving goes. */
  readonly saveStatus: SaveStatus;
  /** Undo and redo. */
  readonly history: HistoryControls;
  /** Goes back to the version. */
  readonly onLeave: () => void;
}

/**
 * Renders the row.
 *
 * @param props - The title, the save state and the actions.
 * @returns The header.
 */
export function PhoneBar({
  title,
  isEdited,
  saveStatus,
  history,
  onLeave,
}: Readonly<PhoneBarProps>): ReactElement {
  const t = useTranslations("patternEditor");
  return (
    <header className="flex shrink-0 items-center gap-1 border-b border-line bg-surface px-2 py-2">
      <BackButton onLeave={onLeave} />
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-sm font-semibold text-text" data-testid="editor-title">
          {title}
        </h1>
        {/* The second badge wraps out of sight when the screen is too narrow for both. */}
        <div className="flex h-5 flex-wrap items-start gap-1 overflow-hidden">
          <SaveBadge status={saveStatus} />
          {isEdited ? (
            <Badge tone="warning" className="shrink-0 whitespace-nowrap" data-testid="editor-edited">
              {t("editedByHand")}
            </Badge>
          ) : null}
        </div>
      </div>
      <HistoryButtons {...history} />
    </header>
  );
}

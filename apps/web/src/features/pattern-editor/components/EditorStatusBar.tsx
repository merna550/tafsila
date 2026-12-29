"use client";
/** The line under the canvas: how saving goes, the unit, the chosen piece and the problems (issue #550). */
import type { PatternDocument } from "@tafsila/schemas";
import { Button } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { AppLocale } from "@/shared/i18n";
import type { SaveStatus } from "../model/save-status";

/** Props of {@link EditorStatusBar}. */
interface EditorStatusBarProps {
  /** The document. */
  readonly doc: PatternDocument;
  /** The chosen piece. */
  readonly pieceId: string | undefined;
  /** How many checks did not pass. */
  readonly problems: number;
  /** Whether another engine than the one of the version drew the document, so it may look a little different. */
  readonly isEngineOther: boolean;
  /** How saving goes. */
  readonly saveStatus: SaveStatus;
  /** Opens the report. */
  readonly onOpenProblems: () => void;
}

/**
 * Renders the status bar.
 *
 * @param props - The document, its save state and the report action.
 * @returns The bar.
 */
export function EditorStatusBar({
  doc,
  pieceId,
  problems,
  isEngineOther,
  saveStatus,
  onOpenProblems,
}: Readonly<EditorStatusBarProps>): ReactElement {
  const t = useTranslations("patternEditor");
  const locale = useLocale() as AppLocale;
  const piece = doc.pieces.find((p) => p.id === pieceId);
  return (
    <footer
      aria-label={t("status.label")}
      className="flex shrink-0 flex-wrap items-center gap-x-4 border-t border-line bg-surface px-4 text-sm text-muted"
    >
      <span data-testid="editor-save-text">
        {t(saveStatus === "saved" ? "save.savedAuto" : `save.${saveStatus}`)}
      </span>
      <span>{t("status.unit")}</span>
      <span data-testid="editor-selected">
        {piece ? t("status.selected", { name: piece.name[locale] }) : t("status.none")}
      </span>
      {isEngineOther ? <span className="text-warning">{t("status.engineOther")}</span> : null}
      <span className="ms-auto">{t("status.pieces", { count: doc.pieces.length })}</span>
      <Button
        variant="text"
        onClick={onOpenProblems}
        aria-haspopup="dialog"
        className="px-2! text-sm!"
        data-testid="editor-problems"
        data-count={problems}
      >
        {t("status.problems", { count: problems })}
      </Button>
    </footer>
  );
}

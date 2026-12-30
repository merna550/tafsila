"use client";
/** Buttons both top bars share: the way back, undo and redo (issue #550). */
import { IconButton } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import type { HistoryControls } from "../model/types";
import { EditorIcon } from "./tool-icons";

/**
 * The way out: back to the version, or to the start screen for a drawing without one.
 *
 * @param props - Component props.
 * @param props.onLeave - Saves and goes back.
 * @returns The button, with an arrow that points to the start of the line.
 */
export function BackButton({ onLeave }: Readonly<{ onLeave: () => void }>): ReactElement {
  const t = useTranslations("patternEditor");
  const dir = DIRECTION[useLocale() as AppLocale];
  return (
    <IconButton
      label={t("back")}
      onClick={onLeave}
      className="shrink-0 text-text!"
      data-testid="editor-leave"
    >
      <EditorIcon>
        <path d={dir === "rtl" ? "M5 12h14m-6-6 6 6-6 6" : "M19 12H5m6-6-6 6 6 6"} />
      </EditorIcon>
    </IconButton>
  );
}

/**
 * Undo and redo. They stay focusable when there is nothing to do, so the keyboard is not thrown off the button.
 *
 * @param props - What can be undone and redone.
 * @returns The two buttons.
 */
export function HistoryButtons({ canUndo, canRedo, undo, redo }: Readonly<HistoryControls>): ReactElement {
  const t = useTranslations("patternEditor");
  return (
    <>
      <IconButton
        label={t("undo")}
        aria-disabled={!canUndo}
        className={canUndo ? "text-text!" : "text-muted! opacity-50"}
        onClick={undo}
        data-testid="editor-undo"
      >
        <EditorIcon>
          <path d="M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3" />
        </EditorIcon>
      </IconButton>
      <IconButton
        label={t("redo")}
        aria-disabled={!canRedo}
        className={canRedo ? "text-text!" : "text-muted! opacity-50"}
        onClick={redo}
        data-testid="editor-redo"
      >
        <EditorIcon>
          <path d="m16 5 4 4-4 4M20 9H10a5 5 0 0 0 0 10h3" />
        </EditorIcon>
      </IconButton>
    </>
  );
}

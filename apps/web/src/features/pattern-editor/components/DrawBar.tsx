"use client";
/** The row above the canvas while something is drawn (board `EditorDraw`): the tool, its switches, and the keys or the buttons for a finger. */
import { Button, Chip } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useEditorStore } from "../hooks/use-editor-store";
import { isDrawTool, isShapeTool } from "../model/sketch";

/** Shown on a phone and under a finger, where there are no keys. */
const TOUCH_ONLY = "lg:hidden! pointer-coarse:inline-flex!";
/** Shown where there are keys. */
const KEYS_ONLY = "hidden lg:block pointer-coarse:hidden";

/**
 * The buttons that replace Enter and Escape.
 *
 * @param props - Component props.
 * @param props.hasPoints - Whether something is drawn.
 * @param props.isShape - Whether two points finish the shape by themselves.
 * @returns The buttons.
 */
function TouchActions({
  hasPoints,
  isShape,
}: Readonly<{ hasPoints: boolean; isShape: boolean }>): ReactElement {
  const t = useTranslations("patternEditor.draw");
  const { finishSketch, stepBack, setTool } = useEditorStore.getState();
  const size = "min-h-12! shrink-0 px-4! text-sm! whitespace-nowrap";
  return (
    <>
      <Button
        variant="secondary"
        className={`${size} ${TOUCH_ONLY}`}
        onClick={() => (hasPoints ? stepBack() : setTool("select"))}
        data-testid="draw-back"
      >
        {t(hasPoints ? "back" : "leave")}
      </Button>
      {isShape ? null : (
        <Button
          className={`${size} ${TOUCH_ONLY}`}
          disabled={!hasPoints}
          onClick={() => finishSketch()}
          data-testid="draw-finish"
        >
          {t("finish")}
        </Button>
      )}
    </>
  );
}

/**
 * Renders the row.
 *
 * @returns The row, or nothing unless a drawing tool is on.
 */
export function DrawBar(): ReactElement | null {
  const t = useTranslations("patternEditor.draw");
  const names = useTranslations("patternEditor.tools");
  const { tool, sketch, isAutoClose, isSnapOn, isAngleStepOn, toggle } = useEditorStore();
  if (!isDrawTool(tool)) return null;
  const isShape = isShapeTool(tool);
  const chip = "shrink-0 px-3! text-sm! whitespace-nowrap max-lg:min-h-12!";
  return (
    <div
      role="group"
      aria-label={t("label")}
      className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-surface px-3 py-1.5"
      data-testid="draw-bar"
    >
      <span className="text-sm font-semibold text-text">{names(tool)}</span>
      {tool === "polygon" ? (
        <Chip
          selected={isAutoClose}
          onClick={() => toggle("isAutoClose")}
          className={chip}
          data-testid="draw-auto-close"
        >
          {t("autoClose")}
        </Chip>
      ) : null}
      <Chip selected={isSnapOn} onClick={() => toggle("isSnapOn")} className={chip} data-testid="draw-snap">
        {t("snap")}
      </Chip>
      {isShape ? null : (
        <Chip
          selected={isAngleStepOn}
          onClick={() => toggle("isAngleStepOn")}
          className={chip}
          data-testid="draw-angle"
        >
          {t("angleStep")}
        </Chip>
      )}
      <span className={`ms-auto text-sm text-muted ${KEYS_ONLY}`}>{t(isShape ? "shapeHint" : "hint")}</span>
      <TouchActions hasPoints={(sketch?.points.length ?? 0) > 0} isShape={isShape} />
    </div>
  );
}

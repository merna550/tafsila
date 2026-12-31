"use client";
/** The row above the canvas while something is drawn (board `EditorDraw`): the tool, its switches, and the keys or the buttons for a finger. */
import { Button, Chip } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { isShapeTool } from "../model/sketch";
import type { DrawTool } from "../model/types";

/** Shown on a phone and under a finger, where there are no keys. */
const TOUCH_ONLY = "lg:hidden! pointer-coarse:inline-flex!";
/** Shown where there are keys. */
const KEYS_ONLY = "hidden lg:block pointer-coarse:hidden";

/** The switches of the row. */
type DrawSwitch = "isAutoClose" | "isSnapOn" | "isAngleStepOn";

/** Props of {@link DrawBar}. */
interface DrawBarProps extends Readonly<Record<DrawSwitch, boolean>> {
  /** The tool in use. */
  readonly tool: DrawTool;
  /** Whether something is drawn. */
  readonly hasPoints: boolean;
  /** Turns a switch on or off. */
  readonly toggle: (key: DrawSwitch) => void;
  /** Makes the piece or line. */
  readonly onFinish: () => void;
  /** Takes the last point back. */
  readonly onBack: () => void;
  /** Puts the tool away. */
  readonly onLeave: () => void;
}

/**
 * The buttons that replace Enter and Escape. A rectangle or circle needs no end: its second point finishes it.
 *
 * @param props - The tool, whether something is drawn, and what the buttons call.
 * @returns The buttons.
 */
function TouchActions({
  tool,
  hasPoints,
  onFinish,
  onBack,
  onLeave,
}: Readonly<Omit<DrawBarProps, DrawSwitch | "toggle">>): ReactElement {
  const t = useTranslations("patternEditor.draw");
  const size = "min-h-12! shrink-0 px-4! text-sm! whitespace-nowrap";
  return (
    <>
      <Button
        variant="secondary"
        className={`${size} ${TOUCH_ONLY}`}
        onClick={hasPoints ? onBack : onLeave}
        data-testid="draw-back"
      >
        {t(hasPoints ? "back" : "leave")}
      </Button>
      {isShapeTool(tool) ? null : (
        <Button
          className={`${size} ${TOUCH_ONLY}`}
          disabled={!hasPoints}
          onClick={onFinish}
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
 * @param props - The tool, its switches and what the buttons call.
 * @returns The row.
 */
export function DrawBar({
  isAutoClose,
  isSnapOn,
  isAngleStepOn,
  toggle,
  ...actions
}: Readonly<DrawBarProps>): ReactElement {
  const t = useTranslations("patternEditor.draw");
  const names = useTranslations("patternEditor.tools");
  const { tool } = actions;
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
      <TouchActions {...actions} />
    </div>
  );
}

"use client";
/** The row of drawing tools with the snap, grid and view switches (issue #550). */
import { Chip, IconButton, Tooltip } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import type { EditorTool } from "../model/types";
import { TOOL_GROUPS, type ToolEntry } from "../model/tools";
import { ToolIcon } from "./tool-icons";

/** Props of {@link EditorToolbar}. */
export interface EditorToolbarProps {
  /** The tool in use. */
  readonly tool: EditorTool;
  /** Changes the tool. */
  readonly setTool: (tool: EditorTool) => void;
  /** Whether a moved node snaps. */
  readonly isSnapOn: boolean;
  /** Turns snapping on or off. */
  readonly toggleSnap: () => void;
  /** Whether the grid shows. */
  readonly isGridOn: boolean;
  /** Shows or hides the grid. */
  readonly toggleGrid: () => void;
}

/**
 * One tool. A tool of a later phase stays reachable with the keyboard, so its hint can say that it is coming.
 *
 * @param props - Component props.
 * @param props.entry - The tool.
 * @param props.tool - The tool in use.
 * @param props.setTool - Changes the tool.
 * @returns The button with its hint.
 */
function ToolButton({
  entry,
  tool,
  setTool,
}: Readonly<{ entry: ToolEntry } & Pick<EditorToolbarProps, "tool" | "setTool">>): ReactElement {
  const t = useTranslations("patternEditor");
  const dir = DIRECTION[useLocale() as AppLocale];
  const name = t(`tools.${entry.key}`);
  if (!entry.tool)
    return (
      <Tooltip content={t("soon", { name })} dir={dir}>
        <IconButton
          label={t("soon", { name })}
          aria-disabled="true"
          className="shrink-0 cursor-not-allowed text-muted! opacity-50"
        >
          <ToolIcon name={entry.key} />
        </IconButton>
      </Tooltip>
    );
  const isOn = tool === entry.tool;
  const hint = t("withKey", { name, key: entry.shortcut ?? "" });
  return (
    <Tooltip content={hint} dir={dir}>
      <IconButton
        label={hint}
        aria-pressed={isOn}
        aria-keyshortcuts={entry.shortcut}
        variant={isOn ? "primary" : "text"}
        className={isOn ? "shrink-0" : "shrink-0 text-text!"}
        onClick={() => setTool(entry.tool!)}
        data-testid={`tool-${entry.key}`}
      >
        <ToolIcon name={entry.key} />
      </IconButton>
    </Tooltip>
  );
}

/**
 * The switches after the tools.
 *
 * @param props - The switches and what turns them.
 * @returns Snap, grid and the view mode; 3D is shown as coming.
 */
function ViewSwitches({
  isSnapOn,
  isGridOn,
  toggleSnap,
  toggleGrid,
}: Readonly<Omit<EditorToolbarProps, "tool" | "setTool">>): ReactElement {
  const t = useTranslations("patternEditor");
  const dir = DIRECTION[useLocale() as AppLocale];
  const solid = t("soon", { name: t("mode.solid") });
  return (
    <div className="ms-auto flex shrink-0 items-center gap-1.5 ps-3">
      <Chip selected={isSnapOn} onClick={toggleSnap} data-testid="toggle-snap">
        {t("snapToggle")}
      </Chip>
      <Chip selected={isGridOn} onClick={toggleGrid} data-testid="toggle-grid">
        {t("gridToggle")}
      </Chip>
      <div role="group" aria-label={t("mode.label")} className="flex items-center gap-1.5">
        <Chip selected aria-label={t("mode.flat")}>
          {t("mode.flat")}
        </Chip>
        <Tooltip content={solid} dir={dir}>
          <Chip
            selected={false}
            aria-disabled="true"
            aria-label={solid}
            className="cursor-not-allowed opacity-50"
          >
            {t("mode.solid")}
          </Chip>
        </Tooltip>
      </div>
    </div>
  );
}

/**
 * Renders the toolbar; it scrolls sideways when the screen is too narrow for every tool.
 *
 * @param props - The tool in use and the switches.
 * @returns The toolbar.
 */
export function EditorToolbar({ tool, setTool, ...switches }: Readonly<EditorToolbarProps>): ReactElement {
  const t = useTranslations("patternEditor");
  const groups = TOOL_GROUPS.flatMap((group, i): ReactNode[] => [
    ...(i === 0
      ? []
      : [<span key={`line-${i}`} aria-hidden="true" className="mx-1.5 h-6 w-px shrink-0 bg-line" />]),
    ...group.map((entry) => <ToolButton key={entry.key} entry={entry} tool={tool} setTool={setTool} />),
  ]);
  return (
    <div
      role="group"
      aria-label={t("toolbar")}
      className="hidden shrink-0 items-center gap-0.5 overflow-x-auto border-b border-line bg-surface px-3 py-1 lg:flex"
    >
      {groups}
      <ViewSwitches {...switches} />
    </div>
  );
}

"use client";
/** The sheet of the "Draw" button on a phone: turning a piece, and every tool that draws (issue #552). */
import { Button, Sheet } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { PHONE_DRAW_TOOLS } from "../../model/tools";
import type { EditorTool } from "../../model/types";
import { ToolIcon } from "../tool-icons";

/** Props of {@link DrawSheet}. */
interface DrawSheetProps {
  /** Whether it is open. */
  readonly open: boolean;
  /** Called when it opens or closes. */
  readonly onOpenChange: (open: boolean) => void;
  /** The tool in use. */
  readonly tool: EditorTool;
  /** Changes the tool. */
  readonly onTool: (tool: EditorTool) => void;
}

/**
 * Renders the sheet; choosing a tool closes it, so the canvas is free.
 *
 * @param props - The tool in use and what changes it.
 * @returns The sheet.
 */
export function DrawSheet({ tool, onTool, ...state }: Readonly<DrawSheetProps>): ReactElement {
  const t = useTranslations("patternEditor");
  const dir = DIRECTION[useLocale() as AppLocale];
  return (
    <Sheet {...state} side="bottom" dir={dir} title={t("phone.drawTitle")} closeLabel={t("phone.close")}>
      <div className="grid grid-cols-2 gap-2">
        {PHONE_DRAW_TOOLS.map((entry) => (
          <Button
            key={entry.key}
            variant={tool === entry.tool ? "primary" : "secondary"}
            aria-pressed={tool === entry.tool}
            className="min-h-12! justify-start! gap-2 px-3! text-sm!"
            onClick={() => {
              state.onOpenChange(false);
              onTool(entry.tool);
            }}
            data-testid={`tool-${entry.key}`}
          >
            <ToolIcon name={entry.key} />
            {t(`tools.${entry.key}`)}
          </Button>
        ))}
      </div>
    </Sheet>
  );
}

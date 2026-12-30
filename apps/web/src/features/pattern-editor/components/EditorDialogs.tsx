"use client";
/** The dialogs of the editor: the report, the list of shortcuts and the question before leaving (issue #550). */
import { Button, Dialog, Sheet } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { ValidationReport, type ViewerTarget } from "@/features/pattern-viewer";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import type { EditorCheck } from "@/shared/pattern-editor";
import { MarkedTitle } from "./tool-icons";

/** Open state of a dialog. */
interface OpenProps {
  /** Whether it is open. */
  readonly open: boolean;
  /** Called when it opens or closes. */
  readonly onOpenChange: (open: boolean) => void;
}

/** Props of {@link ProblemsSheet}. */
interface ProblemsSheetProps extends OpenProps {
  /** The newest checks, or null before the first ones. */
  readonly check: EditorCheck | null;
  /** Shows the place a row points at. */
  readonly onReveal: (targets: readonly ViewerTarget[]) => void;
}

/**
 * The report of the drawing; a row shows its place on the canvas.
 *
 * @param props - The open state and what a chosen row calls.
 * @returns The sheet.
 */
export function ProblemsSheet({ check, onReveal, ...state }: Readonly<ProblemsSheetProps>): ReactElement {
  const t = useTranslations("patternEditor.problems");
  const dir = DIRECTION[useLocale() as AppLocale];
  const [rowKey, setRowKey] = useState<string | null>(null);
  return (
    <Sheet {...state} dir={dir} title={t("title")} description={t("text")} closeLabel={t("close")}>
      {check ? (
        <ValidationReport
          report={check.report}
          scene={check.scene}
          selectedKey={rowKey}
          onSelect={(key, targets) => {
            setRowKey(key);
            onReveal(targets);
          }}
        />
      ) : null}
    </Sheet>
  );
}

/** The shortcuts with the message key of what they do; keys that are words have a message of their own. */
const SHORTCUTS = [
  { label: "tools.select", keys: "V" },
  { label: "tools.nodes", keys: "A" },
  { label: "tools.polygon", keys: "P" },
  { label: "tools.curve", keys: "B" },
  { label: "tools.line", keys: "L" },
  { label: "shortcuts.finish", keys: "Enter" },
  { label: "shortcuts.stepBack", keys: "Esc" },
  { label: "shortcuts.place", keys: "Space" },
  { label: "shortcuts.straight", keys: "Shift" },
  { label: "menu.save", keys: "Ctrl+S" },
  { label: "undo", keys: "Ctrl+Z" },
  { label: "redo", keys: "Ctrl+Shift+Z" },
  { label: "shortcuts.removeChosen", keys: "Delete" },
  { label: "shortcuts.insert", keysLabel: "shortcuts.insertKeys" },
  { label: "shortcuts.move", keysLabel: "shortcuts.arrows" },
  { label: "shortcuts.moveMore", keysLabel: "shortcuts.shiftArrows" },
  { label: "shortcuts.pan", keysLabel: "shortcuts.panKeys" },
  { label: "shortcuts.zoom", keys: "+ / -" },
  { label: "shortcuts.fit", keys: "0" },
] as const;

/**
 * The list of shortcuts.
 *
 * @param props - The open state.
 * @returns The dialog.
 */
export function ShortcutsDialog(props: Readonly<OpenProps>): ReactElement {
  const t = useTranslations("patternEditor");
  const dir = DIRECTION[useLocale() as AppLocale];
  return (
    <Dialog {...props} dir={dir} title={t("shortcuts.title")} closeLabel={t("shortcuts.close")}>
      <dl className="flex flex-col gap-2">
        {SHORTCUTS.map((row) => (
          <div key={row.label} className="flex items-center justify-between gap-4">
            <dt>{t(row.label)}</dt>
            <dd className="shrink-0 rounded-sm border border-line bg-surface-hover px-2 text-sm font-semibold">
              {"keysLabel" in row ? t(row.keysLabel) : <bdi dir="ltr">{row.keys}</bdi>}
            </dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}

/** Props of {@link LeaveDialog}. */
interface LeaveDialogProps extends OpenProps {
  /** Leaves without saving. */
  readonly onLeave: () => void;
  /** Tries to save again. */
  readonly onSave: () => void;
  /** Keeps the drawing on the device. */
  readonly onDownload: () => void;
}

/**
 * Asks before edits that could not be saved are lost.
 *
 * @param props - The open state and the three answers.
 * @returns The dialog.
 */
export function LeaveDialog({
  onLeave,
  onSave,
  onDownload,
  ...state
}: Readonly<LeaveDialogProps>): ReactElement {
  const t = useTranslations("patternEditor.leave");
  const dir = DIRECTION[useLocale() as AppLocale];
  return (
    <Dialog
      {...state}
      dir={dir}
      title={<MarkedTitle tone="danger">{t("title")}</MarkedTitle>}
      description={t("text")}
      closeLabel={t("close")}
    >
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => {
            state.onOpenChange(false);
            onSave();
          }}
          data-testid="leave-stay"
        >
          {t("stay")}
        </Button>
        <Button variant="secondary" onClick={onDownload} data-testid="leave-download">
          {t("download")}
        </Button>
        <Button variant="text" className="text-danger!" onClick={onLeave} data-testid="leave-anyway">
          {t("go")}
        </Button>
      </div>
    </Dialog>
  );
}

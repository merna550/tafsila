"use client";
/** The export of the open drawing: what will not be printed as it looks on the canvas is said first (FR-EDIT-06). */
import { hiddenPieces, withoutPieces } from "@tafsila/pattern-document";
import type { DocumentPiece, PatternDocument } from "@tafsila/schemas";
import { Checkbox } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type ReactElement } from "react";
import { documentExportSource, ExportDialog, type ExportSource } from "@/features/pattern-export";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { useEditorStore } from "../hooks/use-editor-store";

/** Props of {@link EditorExportDialog}. */
interface EditorExportDialogProps {
  /** Whether it is open. */
  readonly open: boolean;
  /** Called when it opens or closes. */
  readonly onOpenChange: (open: boolean) => void;
  /** What is printed on the pages. */
  readonly source: Pick<ExportSource, "meta">;
  /** The drawing. */
  readonly doc: PatternDocument;
}

/** Props of {@link ExportNotes}. */
interface ExportNotesProps {
  /** Hidden pieces that would be printed. */
  readonly hidden: readonly DocumentPiece[];
  /** Whether they are left out. */
  readonly isLeftOut: boolean;
  /** Changes it. */
  readonly onLeaveOut: (isLeftOut: boolean) => void;
  /** Number of internal lines of the printed pieces. */
  readonly lineCount: number;
  /** Whether there is nothing to print. */
  readonly isEmpty: boolean;
}

/**
 * The notes before an export.
 *
 * @param props - What is hidden and what is not printed.
 * @returns The notes, or nothing.
 */
function ExportNotes({
  hidden,
  isLeftOut,
  onLeaveOut,
  lineCount,
  isEmpty,
}: Readonly<ExportNotesProps>): ReactElement | null {
  const t = useTranslations("patternExport.notes");
  const locale = useLocale() as AppLocale;
  if (hidden.length === 0 && lineCount === 0 && !isEmpty) return null;
  const names = new Intl.ListFormat(locale).format(hidden.map((piece) => piece.name[locale]));
  return (
    <div
      className="flex flex-col gap-2 rounded-md border border-warning bg-warning-soft px-3.5 py-2.5 text-base text-text"
      data-testid="export-notes"
    >
      {hidden.length > 0 ? (
        <>
          <p>{t("hiddenPieces", { names })}</p>
          <label className="flex min-h-11 items-center gap-2 text-sm font-semibold">
            <Checkbox checked={isLeftOut} onCheckedChange={(checked) => onLeaveOut(checked === true)} />
            {t("leaveOut")}
          </label>
        </>
      ) : null}
      {lineCount > 0 ? <p>{t("internalLines", { count: lineCount })}</p> : null}
      {isEmpty ? <p>{t("nothing")}</p> : null}
    </div>
  );
}

/**
 * Renders the dialog.
 *
 * @param props - The open state, the drawing and what is printed with it.
 * @returns The dialog.
 */
export function EditorExportDialog({
  source,
  doc,
  ...state
}: Readonly<EditorExportDialogProps>): ReactElement {
  const t = useTranslations("patternEditor");
  const dir = DIRECTION[useLocale() as AppLocale];
  const hiddenIds = useEditorStore((store) => store.hidden);
  const [isLeftOut, setIsLeftOut] = useState(false);
  const hidden = useMemo(() => hiddenPieces(doc, hiddenIds), [doc, hiddenIds]);
  const printed = useMemo(() => (isLeftOut ? withoutPieces(doc, hidden) : doc), [doc, hidden, isLeftOut]);
  const { title } = source.meta;
  const exportSource = useMemo(
    () => documentExportSource(source, printed, t("editedTitle", { title })),
    [source, printed, t, title],
  );
  const isEmpty = printed.pieces.length === 0;
  const lineCount = printed.lines.filter((line) => line.pieceId !== undefined).length;
  return (
    <ExportDialog
      {...state}
      source={exportSource}
      dir={dir}
      canExport={!isEmpty}
      notes={<ExportNotes {...{ hidden, isLeftOut, lineCount, isEmpty }} onLeaveOut={setIsLeftOut} />}
    />
  );
}

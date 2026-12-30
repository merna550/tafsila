"use client";
/** The list of files she imported, with the button that imports another one (FR-EDIT-10, board EditorDraw). */
import type { PatternDocumentListItem } from "@tafsila/schemas";
import { Button, PlusIcon } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useId, useState, type ReactElement } from "react";
import { useDeletePatternDocument, usePatternDocuments } from "@/entities/pattern-document";
import { DataState } from "@/shared/data-state";
import { useApiErrorHandler } from "@/shared/error-display";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { DeleteDrawingDialog } from "./components/DeleteDrawingDialog";
import { DrawingRow } from "./components/DrawingRow";
import { ImportPatternDialog } from "./components/ImportPatternDialog";
import { useImportPattern } from "./hooks/use-import-pattern";

/**
 * Renders the button that imports a file, with its dialog.
 *
 * @param props - Component props.
 * @param props.dir - Page direction.
 * @returns The button and the closed dialog.
 */
function ImportFile({ dir }: Readonly<{ dir: "rtl" | "ltr" }>): ReactElement {
  const t = useTranslations("patternImport.list");
  const flow = useImportPattern();
  const [isOpen, setIsOpen] = useState(false);
  /** Closes the import and forgets the file. */
  const close = (): void => {
    flow.reset();
    setIsOpen(false);
  };
  return (
    <>
      <Button onClick={() => setIsOpen(true)} data-testid="import-open">
        <PlusIcon className="size-4" />
        {t("import")}
      </Button>
      <ImportPatternDialog open={isOpen} onClose={close} flow={flow} dir={dir} />
    </>
  );
}

/**
 * Renders the list with its two dialogs.
 *
 * @returns The section.
 */
export function ImportedDrawings(): ReactElement {
  const t = useTranslations("patternImport");
  const dir = DIRECTION[useLocale() as AppLocale];
  const headingId = useId();
  const list = usePatternDocuments("import");
  const remove = useDeletePatternDocument();
  const handleError = useApiErrorHandler();
  const [doomed, setDoomed] = useState<PatternDocumentListItem | null>(null);
  /** Deletes the drawing she confirmed. */
  const confirmDelete = (): void => {
    if (!doomed) return;
    remove.mutate(doomed.id, {
      onSuccess: () => setDoomed(null),
      onError: (error) => handleError(error, "action"),
    });
  };
  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-5"
      data-testid="imported-drawings"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id={headingId} className="m-0 text-lg font-semibold text-text">
          {t("list.title")}
        </h2>
        <ImportFile dir={dir} />
      </div>
      <p className="m-0 text-base text-muted">{t("list.text")}</p>
      <DataState
        isPending={list.isPending}
        error={list.error}
        isEmpty={list.documents.length === 0}
        onRetry={list.refetch}
        emptyTitle={t("list.empty")}
        emptyDescription={t("list.emptyText")}
      >
        <ul>
          {list.documents.map((drawing) => (
            <DrawingRow key={drawing.id} drawing={drawing} onDelete={() => setDoomed(drawing)} />
          ))}
        </ul>
        {list.hasMore ? (
          <Button variant="secondary" onClick={list.loadMore} disabled={list.isLoadingMore}>
            {t("list.more")}
          </Button>
        ) : null}
      </DataState>
      <DeleteDrawingDialog
        title={doomed?.title ?? null}
        onCancel={() => setDoomed(null)}
        onConfirm={confirmDelete}
        isPending={remove.isPending}
        dir={dir}
      />
    </section>
  );
}

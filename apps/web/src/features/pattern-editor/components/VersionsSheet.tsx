"use client";
/** The versions of the drawing: keep one now, bring one back, delete one (issue #575). The panel is on no board yet. */
import { Badge, Button, Dialog, Sheet, Skeleton } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type ReactElement } from "react";
import { ApiErrorView, routeError } from "@/shared/error-display";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import type { DocumentStorage } from "../hooks/use-document-storage";
import { toVersionRows, type VersionRow } from "../model/version-rows";

/** Props of {@link VersionItem}. */
interface VersionItemProps {
  /** The version. */
  readonly row: VersionRow;
  /** Whether another action is running. */
  readonly isBusy: boolean;
  /** Brings it back. */
  readonly onRestore: () => void;
  /** Asks before deleting it. */
  readonly onDelete: () => void;
}

/**
 * One version with its actions.
 *
 * @param props - The version and what its buttons do.
 * @returns The list item.
 */
function VersionItem({ row, isBusy, onRestore, onDelete }: Readonly<VersionItemProps>): ReactElement {
  const t = useTranslations("patternEditor.versions");
  const { versionNo: n, kind, day, time } = row;
  return (
    <li
      className="flex flex-col gap-1 rounded-md border border-line p-3"
      data-testid="document-version"
      data-version-no={n}
    >
      <h3 className="flex items-center gap-2 text-base font-semibold text-text">
        {t("version", { n })}
        <Badge tone={kind === "manual" ? "info" : "neutral"}>{t(`kinds.${kind}`)}</Badge>
      </h3>
      <p className="text-sm text-muted">{t("when", { day, time })}</p>
      <div className="flex gap-2">
        <Button
          variant="secondary"
          className="px-4! text-sm!"
          disabled={isBusy}
          onClick={onRestore}
          aria-label={t("restoreOne", { n })}
          data-testid="restore-document-version"
        >
          {t("restore")}
        </Button>
        {row.canDelete ? (
          <Button
            variant="text"
            className="px-3! text-sm!"
            disabled={isBusy}
            onClick={onDelete}
            aria-label={t("deleteOne", { n })}
            data-testid="delete-document-version"
          >
            {t("delete")}
          </Button>
        ) : null}
      </div>
    </li>
  );
}

/** Props of {@link DeleteVersionDialog}. */
interface DeleteVersionDialogProps {
  /** The version to delete, or null while closed. */
  readonly row: VersionRow | null;
  /** Closes the dialog. */
  readonly onClose: () => void;
  /** Deletes the version. */
  readonly onConfirm: (row: VersionRow) => void;
}

/**
 * Asks before a version is deleted for good.
 *
 * @param props - The version and the actions.
 * @returns The dialog.
 */
function DeleteVersionDialog({ row, onClose, onConfirm }: Readonly<DeleteVersionDialogProps>): ReactElement {
  const t = useTranslations("patternEditor.versions.deleteDialog");
  const dir = DIRECTION[useLocale() as AppLocale];
  return (
    <Dialog
      open={row !== null}
      onOpenChange={onClose}
      dir={dir}
      title={t("title", { n: row?.versionNo ?? 0 })}
      description={t("text")}
      closeLabel={t("close")}
      footer={
        <>
          <Button
            variant="danger"
            onClick={() => {
              if (row) onConfirm(row);
              onClose();
            }}
            data-testid="confirm-delete-version"
          >
            {t("confirm")}
          </Button>
          <Button variant="secondary" onClick={onClose}>
            {t("cancel")}
          </Button>
        </>
      }
    />
  );
}

/**
 * The list, or its loading and error states.
 *
 * @param props - Component props.
 * @param props.storage - The stored document.
 * @param props.onDelete - Asks before deleting a version.
 * @returns The list.
 */
function VersionList({
  storage: { versions, isBusy, restoreVersion },
  onDelete,
}: Readonly<{ storage: DocumentStorage; onDelete: (row: VersionRow) => void }>): ReactElement {
  const t = useTranslations("patternEditor.versions");
  const locale = useLocale() as AppLocale;
  const rows = useMemo(() => toVersionRows(versions.data ?? [], locale), [versions.data, locale]);
  if (versions.isPending) return <Skeleton variant="table" />;
  if (versions.error)
    return (
      <ApiErrorView
        route={routeError(versions.error, "load", locale)}
        onRetry={() => void versions.refetch()}
      />
    );
  return (
    <ul aria-label={t("title")} className="flex flex-col gap-2">
      {rows.map((row) => (
        <VersionItem
          key={row.id}
          row={row}
          isBusy={isBusy}
          onRestore={() => restoreVersion(row)}
          onDelete={() => onDelete(row)}
        />
      ))}
    </ul>
  );
}

/** Props of {@link VersionsSheet}. */
interface VersionsSheetProps {
  /** Whether it is open. */
  readonly open: boolean;
  /** Called when it opens or closes. */
  readonly onOpenChange: (open: boolean) => void;
  /** The stored document. */
  readonly storage: DocumentStorage;
}

/**
 * Renders the panel. It stays open while an action runs, so nothing is drawn while a version is brought back.
 *
 * @param props - The open state and the stored document.
 * @returns The sheet.
 */
export function VersionsSheet({ open, onOpenChange, storage }: Readonly<VersionsSheetProps>): ReactElement {
  const t = useTranslations("patternEditor.versions");
  const dir = DIRECTION[useLocale() as AppLocale];
  const [toDelete, setToDelete] = useState<VersionRow | null>(null);
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => (storage.isBusy ? undefined : onOpenChange(next))}
      dir={dir}
      title={t("title")}
      description={t("text")}
      closeLabel={t("close")}
    >
      <div className="flex flex-col gap-4">
        <Button disabled={storage.isBusy} onClick={storage.keepVersion} data-testid="keep-document-version">
          {t("keep")}
        </Button>
        <VersionList storage={storage} onDelete={setToDelete} />
      </div>
      <DeleteVersionDialog
        row={toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={storage.deleteVersion}
      />
    </Sheet>
  );
}

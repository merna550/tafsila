"use client";
/** The versions of the drawing: keep one now, bring one back, delete one, from the board `EditorMobile` (issues #575, #550). */
import { Badge, Button, Dialog, EmptyState, Sheet, Skeleton } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type ReactElement, type ReactNode } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import type { DocumentStorage } from "../model/document-storage";
import { toVersionRows, type VersionRow } from "../model/version-rows";
import { EditorIcon } from "./tool-icons";

/** Look of one row; the last one has no line under it. */
const ROW_CLASSES = "flex items-center gap-3 border-b border-line py-3 last:border-b-0";
/** Rows shown while the list loads. */
const LOADING_ROWS = ["first", "second", "third"];

/**
 * The text of a row: a time with its badges, and a line under it.
 *
 * @param props - Component props.
 * @param props.when - The time.
 * @param props.badges - The badges.
 * @param props.text - The line.
 * @returns The text.
 */
function RowText({
  when,
  badges,
  text,
}: Readonly<{ when: string; badges: ReactNode; text: string }>): ReactElement {
  return (
    <div className="min-w-0 flex-1">
      <h3 className="flex flex-wrap items-center gap-x-2 text-sm font-semibold text-text">
        <span className="inline-block first-letter:uppercase">{when}</span>
        {badges}
      </h3>
      <p className="text-sm text-muted">{text}</p>
    </div>
  );
}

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
  const { versionNo: n, kind, when } = row;
  return (
    <li className={ROW_CLASSES} data-testid="document-version" data-version-no={n}>
      <RowText
        when={when}
        badges={<Badge tone={kind === "manual" ? "info" : "neutral"}>{t(`kinds.${kind}`)}</Badge>}
        text={t(`details.${kind}`, { n })}
      />
      <div className="flex shrink-0 gap-1">
        <Button
          variant="secondary"
          className="px-3! text-sm!"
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
            className="px-3! text-sm! text-muted!"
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
 * Three rows without content.
 *
 * @returns The placeholder.
 */
function LoadingRows(): ReactElement {
  const t = useTranslations("patternEditor.versions");
  return (
    <div role="status" aria-label={t("loading")} data-testid="versions-loading">
      {LOADING_ROWS.map((row) => (
        <div key={row} className="flex flex-col gap-2 border-b border-line py-3 last:border-b-0">
          <Skeleton className="w-3/5!" />
          <Skeleton className="h-3! w-4/5!" />
        </div>
      ))}
    </div>
  );
}

/**
 * Says that the list could not be read; the drawing itself is fine.
 *
 * @param props - Component props.
 * @param props.onRetry - Reads it again.
 * @returns The message.
 */
function LoadError({ onRetry }: Readonly<{ onRetry: () => void }>): ReactElement {
  const t = useTranslations("patternEditor.versions");
  return (
    <div role="alert" className="rounded-md bg-danger-soft p-3 text-sm" data-testid="versions-error">
      <p className="text-danger">{t("loadError")}</p>
      <Button variant="secondary" className="mt-2 px-4! text-sm!" onClick={onRetry}>
        {t("retry")}
      </Button>
    </div>
  );
}

/** Props of {@link VersionList}. */
interface VersionListProps {
  /** The stored document. */
  readonly storage: Pick<DocumentStorage, "versions" | "isBusy" | "restoreVersion" | "status">;
  /** Asks before deleting a version. */
  readonly onDelete: (row: VersionRow) => void;
}

/**
 * The drawing as it is now and the versions under it, or the loading, empty and error states.
 *
 * @param props - The stored document and the delete question.
 * @returns The list.
 */
export function VersionList({
  storage: { versions, isBusy, restoreVersion, status },
  onDelete,
}: Readonly<VersionListProps>): ReactElement {
  const t = useTranslations("patternEditor.versions");
  const saveText = useTranslations("patternEditor.save");
  const locale = useLocale() as AppLocale;
  const rows = useMemo(() => toVersionRows(versions.data ?? [], new Date(), locale), [versions.data, locale]);
  if (versions.isPending) return <LoadingRows />;
  if (versions.error) return <LoadError onRetry={() => void versions.refetch()} />;
  if (rows.length === 0)
    return (
      <EmptyState
        icon={
          <EditorIcon>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </EditorIcon>
        }
        title={t("empty")}
        description={t("emptyText")}
      />
    );
  return (
    <ul aria-label={t("title")}>
      <li className={ROW_CLASSES} data-testid="current-drawing">
        <RowText
          when={t("now")}
          badges={<Badge tone="success">{t("current")}</Badge>}
          text={saveText(status === "saved" ? "savedAuto" : status)}
        />
      </li>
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
  /** Whether there is room beside the canvas; else it comes up from the bottom. */
  readonly isWide: boolean;
}

/**
 * Renders the panel. It stays open while an action runs, so nothing is drawn while a version is brought back.
 *
 * @param props - The open state and the stored document.
 * @returns The sheet.
 */
export function VersionsSheet({
  open,
  onOpenChange,
  storage,
  isWide,
}: Readonly<VersionsSheetProps>): ReactElement {
  const t = useTranslations("patternEditor.versions");
  const dir = DIRECTION[useLocale() as AppLocale];
  const [toDelete, setToDelete] = useState<VersionRow | null>(null);
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => (storage.isBusy ? undefined : onOpenChange(next))}
      side={isWide ? "end" : "bottom"}
      dir={dir}
      title={t("title")}
      description={t("text")}
      closeLabel={t("close")}
    >
      <div className="flex flex-col gap-2">
        <Button
          variant={isWide ? "primary" : "secondary"}
          disabled={storage.isBusy}
          onClick={storage.keepVersion}
          data-testid="keep-document-version"
        >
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

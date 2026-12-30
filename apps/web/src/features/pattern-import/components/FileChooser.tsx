"use client";
/** The drop zone of the import: one SVG file, dropped or chosen. */
import { IMPORT_FILE_LIMITS } from "@tafsila/pattern-document";
import { Button, DropZone, UploadIcon, useFileDrop } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Bytes in a megabyte. */
export const BYTES_PER_MB = 1_000_000;

/** Props of {@link FileChooser}. */
interface FileChooserProps {
  /** Called with a dropped file. */
  readonly onFile: (file: File) => void;
  /** Opens the file picker. */
  readonly onBrowse: () => void;
  /** While true no file is taken. */
  readonly disabled: boolean;
}

/**
 * Renders the zone. Of several dropped files the first one is read.
 *
 * @param props - The handlers.
 * @returns The zone.
 */
export function FileChooser({ onFile, onBrowse, disabled }: Readonly<FileChooserProps>): ReactElement {
  const t = useTranslations("patternImport");
  const [isDragging, dropProps] = useFileDrop(([file]) => {
    if (file) onFile(file);
  }, disabled);
  return (
    <div {...dropProps} data-testid="import-drop">
      <DropZone
        isDragging={isDragging}
        icon={<UploadIcon className="size-8 text-primary" />}
        title={<strong className="font-semibold">{t("drop.title")}</strong>}
        hint={t("drop.limit", { mb: IMPORT_FILE_LIMITS.bytes / BYTES_PER_MB })}
      >
        <Button variant="text" className="underline" onClick={onBrowse} disabled={disabled}>
          {t("drop.choose")}
        </Button>
      </DropZone>
    </div>
  );
}

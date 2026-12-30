"use client";
/** The photo area: the drop zone, then the thumbnails; drag-and-drop and the file picker (FR-DES-01). */
import { Button, DropZone, useFileDrop } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useRef, type ReactElement } from "react";
import type { PhotoErrorKey, PhotoItem } from "../model/photo-rules";
import { FileInput } from "./FileInput";
import { PhotoGrid } from "./PhotoGrid";

/** Props for {@link PhotoPicker}. */
interface PhotoPickerProps {
  readonly items: readonly PhotoItem[];
  readonly previews: Readonly<Record<string, string>>;
  /** Message key of the last refused file, or null. */
  readonly notice: PhotoErrorKey | null;
  readonly disabled: boolean;
  readonly onAdd: (files: readonly File[]) => void;
  readonly onRemove: (id: string) => void;
}

/**
 * Renders the drop zone or the thumbnails, the hidden file input and the notice.
 *
 * @param props - The photos, previews, notice and handlers.
 * @returns The picker.
 */
export function PhotoPicker({
  items,
  previews,
  notice,
  disabled,
  onAdd,
  onRemove,
}: Readonly<PhotoPickerProps>): ReactElement {
  const t = useTranslations("uploadDesign");
  const input = useRef<HTMLInputElement>(null);
  const [isDragging, dropProps] = useFileDrop(onAdd, disabled);
  /** Opens the file picker. */
  const choose = (): void => {
    input.current?.click();
  };
  return (
    <div className="flex flex-col gap-3" {...dropProps}>
      <FileInput inputRef={input} onFiles={onAdd} />
      {items.length === 0 ? (
        <DropZone
          isDragging={isDragging}
          title={<h2 className="m-0 text-xl font-semibold">{t("dropTitle")}</h2>}
          hint={t("dropHint")}
        >
          <Button onClick={choose} disabled={disabled}>
            {t("choose")}
          </Button>
        </DropZone>
      ) : (
        <PhotoGrid
          items={items}
          previews={previews}
          disabled={disabled}
          onChoose={choose}
          onRemove={onRemove}
        />
      )}
      {notice ? (
        <p
          role="alert"
          className="m-0 rounded-md border border-danger bg-accent-soft px-3.5 py-2.5 text-base"
        >
          {t(`errors.${notice}`)}
        </p>
      ) : null}
    </div>
  );
}

"use client";
/** The photo picker of the public request form: up to 3 photos with a small preview and a remove button each. */
import { MAX_REQUEST_PHOTOS } from "@tafsila/schemas";
import { Button, CloseIcon, PlusIcon } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactElement } from "react";

/** Content types the picker offers; the browser converts them to JPEG before upload and HEIC is listed so phones show it. */
const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif";

/** Props for {@link PhotoPicker}. */
export interface PhotoPickerProps {
  /** Files picked so far. */
  readonly photos: readonly File[];
  /** Called with the newly chosen files. */
  readonly onPick: (files: readonly File[]) => void;
  /** Called with the position of the photo to remove. */
  readonly onRemove: (index: number) => void;
  /** Disables the controls while the request is being sent. */
  readonly disabled: boolean;
}

/** Props for {@link Preview}. */
interface PreviewProps {
  readonly file: File;
  readonly position: number;
  readonly disabled: boolean;
  readonly onRemove: () => void;
}

/**
 * One preview with its remove button; the object URL is released when the preview goes away.
 *
 * @param props - The file, its 1-based position and the remove handler.
 * @returns The preview.
 */
function Preview({ file, position, disabled, onRemove }: Readonly<PreviewProps>): ReactElement {
  const t = useTranslations("publicRequest.form");
  const [url, setUrl] = useState<string | undefined>();
  useEffect(() => {
    const made = URL.createObjectURL(file);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [file]);
  return (
    <li
      className="relative size-24 shrink-0 overflow-hidden rounded-md bg-surface-hover"
      data-testid="request-photo"
    >
      {url ? <img src={url} alt={t("photoAlt", { n: position })} className="size-full object-cover" /> : null}
      <button
        type="button"
        aria-label={t("photoRemove", { n: position })}
        disabled={disabled}
        onClick={onRemove}
        className="absolute start-1 top-1 flex size-11 items-center justify-center text-text disabled:opacity-50"
      >
        <span className="flex size-7 items-center justify-center rounded-full bg-surface shadow-card">
          <CloseIcon className="size-4" />
        </span>
      </button>
    </li>
  );
}

/**
 * Renders the picker.
 *
 * @param props - The picked files and the handlers.
 * @returns The picker.
 */
export function PhotoPicker({
  photos,
  onPick,
  onRemove,
  disabled,
}: Readonly<PhotoPickerProps>): ReactElement {
  const t = useTranslations("publicRequest.form");
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold text-text">{t("photos")}</span>
      <ul className="m-0 flex list-none gap-3 overflow-x-auto p-0">
        {photos.map((file, index) => (
          <Preview
            key={`${file.name}-${file.size}-${file.lastModified}-${index}`}
            file={file}
            position={index + 1}
            disabled={disabled}
            onRemove={() => onRemove(index)}
          />
        ))}
      </ul>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        data-testid="request-photo-input"
        aria-label={t("photosAdd")}
        onChange={(event) => {
          onPick([...(event.target.files ?? [])]);
          event.target.value = "";
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="secondary"
          disabled={disabled || photos.length >= MAX_REQUEST_PHOTOS}
          onClick={() => input.current?.click()}
        >
          <PlusIcon className="size-4" />
          {t("photosAdd")}
        </Button>
        <span className="text-sm text-muted">
          {t("photosCount", { n: photos.length, max: MAX_REQUEST_PHOTOS })}
        </span>
      </div>
      <p className="text-sm text-muted">{t("photosHint")}</p>
    </div>
  );
}

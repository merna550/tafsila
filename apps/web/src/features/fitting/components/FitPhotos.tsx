"use client";
/** The fitting photos card: a front and a back place, each with the picture or an add button, and a remove button on a picture. */
import type { FitPhotoSlot } from "@tafsila/schemas";
import { Card, CloseIcon, PlusIcon } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useRef, type ReactElement } from "react";

/** Props for {@link FitPhotos}. */
export interface FitPhotosProps {
  /** Read URLs by slot; a missing slot has no photo. */
  readonly urls: Readonly<Partial<Record<FitPhotoSlot, string>>>;
  /** True while a photo is being added or removed. */
  readonly busy: boolean;
  /** Called with the slot and the chosen file. */
  readonly onAdd: (slot: FitPhotoSlot, file: File) => void;
  /** Called with the slot to empty. */
  readonly onRemove: (slot: FitPhotoSlot) => void;
}

/** Content types the picker offers (the browser converts them to JPEG before upload). */
const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif";

/** The two places, front first. */
const SLOTS: readonly FitPhotoSlot[] = ["front", "back"];

/** Props for {@link Slot}. */
interface SlotProps extends Omit<FitPhotosProps, "urls"> {
  readonly slot: FitPhotoSlot;
  readonly url: string | undefined;
}

/**
 * One place: the picture with a remove button, or a button that opens the file picker.
 *
 * @param props - The slot and its state.
 * @returns The list item.
 */
function Slot({ slot, url, busy, onAdd, onRemove }: Readonly<SlotProps>): ReactElement {
  const t = useTranslations("fitting.photos");
  const input = useRef<HTMLInputElement>(null);
  const label = t(slot);
  return (
    <li className="relative flex aspect-3/4 flex-1 items-center justify-center overflow-hidden rounded-md bg-surface-hover">
      {url === undefined ? (
        <button
          type="button"
          disabled={busy}
          aria-label={t("add", { slot: label })}
          onClick={() => input.current?.click()}
          className="flex size-full flex-col items-center justify-center gap-1 border border-dashed border-line text-sm text-muted disabled:opacity-50"
        >
          <PlusIcon className="size-5" />
          {label}
        </button>
      ) : (
        <>
          <img
            src={url}
            alt={t("alt", { slot: label })}
            className="size-full object-cover"
            data-testid={`fit-photo-${slot}`}
          />
          <button
            type="button"
            disabled={busy}
            aria-label={t("remove", { slot: label })}
            onClick={() => onRemove(slot)}
            className="absolute start-1 top-1 flex size-11 items-center justify-center text-text disabled:opacity-50"
          >
            <span className="flex size-7 items-center justify-center rounded-full bg-surface shadow-card">
              <CloseIcon className="size-4" />
            </span>
          </button>
        </>
      )}
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        hidden
        data-testid={`fit-photo-input-${slot}`}
        aria-label={t("add", { slot: label })}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onAdd(slot, file);
          event.target.value = "";
        }}
      />
    </li>
  );
}

/**
 * Renders the card with the two places.
 *
 * @param props - The URLs, the busy flag and the handlers.
 * @returns The card.
 */
export function FitPhotos({ urls, busy, onAdd, onRemove }: Readonly<FitPhotosProps>): ReactElement {
  const t = useTranslations("fitting.photos");
  return (
    <Card title={t("title")}>
      <ul className="m-0 flex list-none gap-3 p-0">
        {SLOTS.map((slot) => (
          <Slot key={slot} slot={slot} url={urls[slot]} busy={busy} onAdd={onAdd} onRemove={onRemove} />
        ))}
      </ul>
    </Card>
  );
}

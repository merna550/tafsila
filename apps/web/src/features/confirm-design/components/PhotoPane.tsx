"use client";
/** The photo pane of the review: the front photo large, the others as small thumbnails; a photo that cannot load never blocks the review (FR-DES-03). */
import type { DesignPhotosResponse } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import { useState, type ReactElement } from "react";
import { useDesignPhotos } from "@/features/upload-design";

/** One photo of the list. */
type Photo = DesignPhotosResponse["photos"][number];

/** Props for {@link PhotoPane}. */
interface PhotoPaneProps {
  /** The design whose photos are shown. */
  readonly designId: string;
}

/**
 * Renders one photo, or a neutral placeholder when there is none or the image fails to load.
 *
 * @param props - The photo (undefined when missing) and the style of the frame.
 * @returns The picture or the placeholder.
 */
function PhotoImage({
  photo,
  className,
}: Readonly<{ photo: Photo | undefined; className: string }>): ReactElement {
  const t = useTranslations("confirmDesign.photo");
  const slot = useTranslations("uploadDesign");
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (photo === undefined || failedUrl === photo.url) {
    return (
      <div
        data-testid="photo-unavailable"
        className={`flex items-center justify-center bg-surface-hover p-4 text-center text-sm text-muted ${className}`}
      >
        {t("unavailable")}
      </div>
    );
  }
  return (
    <img
      src={photo.url}
      alt={slot("photoAlt", { slot: slot(`slot.${photo.slot}`) })}
      onError={() => setFailedUrl(photo.url)}
      className={`bg-surface-hover object-contain ${className}`}
    />
  );
}

/**
 * Renders the pane from the design's signed photo URLs.
 *
 * @param props - The design id.
 * @returns The pane.
 */
export function PhotoPane({ designId }: Readonly<PhotoPaneProps>): ReactElement {
  const t = useTranslations("confirmDesign.photo");
  const photos = useDesignPhotos(designId).data?.photos ?? [];
  const front = photos.find((photo) => photo.slot === "front");
  const others = photos.filter((photo) => photo.slot !== "front");
  return (
    <aside
      data-testid="photo-pane"
      className="flex flex-col gap-3 rounded-lg border border-line bg-primary-soft p-4"
    >
      <p className="m-0 text-sm font-semibold text-muted">{t("caption")}</p>
      <PhotoImage photo={front} className="mx-auto max-h-80 w-full rounded-lg lg:max-h-screen" />
      {others.length === 0 ? null : (
        <ul aria-label={t("others")} className="m-0 flex list-none flex-wrap gap-2 p-0">
          {others.map((photo) => (
            <li key={photo.slot}>
              <PhotoImage photo={photo} className="size-20 rounded-md" />
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

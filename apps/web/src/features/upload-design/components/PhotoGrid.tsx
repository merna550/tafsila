/** The filled state of the photo area: the thumbnails, the "Add photo" tile and the count line (FR-DES-01). */
import { AddTile } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { freePlaces, slotAt, type PhotoItem } from "../model/photo-rules";
import { PhotoTile } from "./PhotoTile";

/** Props for {@link PhotoGrid}. */
interface PhotoGridProps {
  readonly items: readonly PhotoItem[];
  readonly previews: Readonly<Record<string, string>>;
  readonly disabled: boolean;
  readonly onChoose: () => void;
  readonly onRemove: (id: string) => void;
}

/**
 * Renders the thumbnails and the add tile.
 *
 * @param props - The photos, previews and handlers.
 * @returns The grid.
 */
export function PhotoGrid({
  items,
  previews,
  disabled,
  onChoose,
  onRemove,
}: Readonly<PhotoGridProps>): ReactElement {
  const t = useTranslations("uploadDesign");
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5 shadow-card">
      <div className="flex flex-wrap items-start gap-3">
        {items.map((item, index) => (
          <PhotoTile
            key={item.id}
            item={item}
            slot={slotAt(index)}
            previewUrl={previews[item.id]}
            onRemove={onRemove}
          />
        ))}
        {freePlaces(items.length) > 0 ? (
          <AddTile onClick={onChoose} disabled={disabled} className="size-28 text-base">
            {t("add")}
          </AddTile>
        ) : null}
      </div>
      <p className="m-0 text-sm text-muted">{t("count", { count: String(items.length) })}</p>
    </div>
  );
}

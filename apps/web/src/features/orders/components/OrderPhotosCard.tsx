"use client";
/** The photos card of an order page: a strip of thumbnails with add and remove (FR-WS-17); at most 6 photos. */
import { MAX_ORDER_PHOTOS } from "@tafsila/schemas";
import { Button, Card, CloseIcon, PlusIcon, Spinner } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useRef, type ReactElement } from "react";
import { useOrderPhotoActions } from "../hooks/use-order-photo-actions";
import { useOrderPhotos } from "../hooks/use-order-photos";

/** Props for {@link OrderPhotosCard}. */
interface OrderPhotosCardProps {
  /** Order id. */
  readonly orderId: string;
}

/** Content types the picker offers; the browser converts them to JPEG before upload and HEIC is listed so phones show it. */
const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif";

/** Props for {@link PhotoThumb}. */
interface PhotoThumbProps {
  readonly url: string;
  readonly position: number;
  readonly disabled: boolean;
  readonly onRemove: () => void;
}

/**
 * One thumbnail with its remove button.
 *
 * @param props - The read URL, the 1-based position, and the remove handler.
 * @returns The thumbnail.
 */
function PhotoThumb({ url, position, disabled, onRemove }: Readonly<PhotoThumbProps>): ReactElement {
  const t = useTranslations("orders.photos");
  return (
    <li
      className="relative size-28 shrink-0 overflow-hidden rounded-md bg-surface-hover"
      data-testid="order-photo"
    >
      <img src={url} alt={t("alt", { n: position })} className="size-full object-cover" />
      <button
        type="button"
        aria-label={t("remove", { n: position })}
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
 * Renders the card: the photos in a row that scrolls sideways, and the add button.
 *
 * @param props - The order id.
 * @returns The card.
 */
export function OrderPhotosCard({ orderId }: Readonly<OrderPhotosCardProps>): ReactElement {
  const t = useTranslations("orders.photos");
  const query = useOrderPhotos(orderId);
  const actions = useOrderPhotoActions(orderId);
  const input = useRef<HTMLInputElement>(null);
  const photos = query.data?.photos ?? [];
  const full = photos.length >= MAX_ORDER_PHOTOS;
  return (
    <Card title={t("title")}>
      <div className="flex flex-col gap-3">
        {query.isPending ? <Spinner label={t("loading")} /> : null}
        {query.isSuccess && photos.length === 0 ? <p className="text-sm text-muted">{t("empty")}</p> : null}
        <ul className="m-0 flex list-none gap-3 overflow-x-auto p-0">
          {photos.map((photo) => (
            <PhotoThumb
              key={photo.path}
              url={photo.url}
              position={photo.index + 1}
              disabled={actions.removing}
              onRemove={() => void actions.remove(photo.index)}
            />
          ))}
        </ul>
        <input
          ref={input}
          type="file"
          accept={ACCEPT}
          multiple
          hidden
          data-testid="order-photo-input"
          aria-label={t("add")}
          onChange={(event) => {
            void actions.add([...(event.target.files ?? [])], photos.length);
            event.target.value = "";
          }}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="secondary"
            disabled={full || actions.adding}
            onClick={() => input.current?.click()}
          >
            <PlusIcon className="size-4" />
            {actions.adding ? t("adding") : t("add")}
          </Button>
          <span className="text-sm text-muted">
            {full ? t("full") : t("count", { n: photos.length, max: MAX_ORDER_PHOTOS })}
          </span>
        </div>
        {actions.problem ? (
          <p role="alert" className="m-0 text-sm text-danger">
            {actions.problem}
          </p>
        ) : null}
      </div>
    </Card>
  );
}

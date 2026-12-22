/** The photos of a request: the first as a big tile, the rest as thumbnails. Photos from the public are shown as <img> only: never a link to the file, never an embedded document (ADR-441, ADR-450). */
import type { IncomingRequest } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";

/** Props for {@link RequestPhotos}. */
export interface RequestPhotosProps {
  /** The request whose photos are shown. */
  readonly request: IncomingRequest;
}

/**
 * Renders the photo column of a card; a placeholder with the client's initial when no photo came.
 *
 * @param props - The request.
 * @returns The column.
 */
export function RequestPhotos({ request }: Readonly<RequestPhotosProps>): ReactElement {
  const t = useTranslations("requests.card");
  const [first, ...rest] = request.photos;
  return (
    <div className="flex shrink-0 flex-col gap-2 sm:w-28">
      <div className="flex h-40 items-center justify-center overflow-hidden rounded-md bg-primary-soft sm:h-36">
        {first ? (
          <img
            src={first.signedUrl}
            alt={t("photoAlt", { piece: request.piece })}
            referrerPolicy="no-referrer"
            className="size-full object-cover"
            data-testid="request-photo"
          />
        ) : (
          <span aria-hidden="true" className="text-3xl font-bold text-primary">
            {[...request.name][0]}
          </span>
        )}
      </div>
      {rest.length > 0 ? (
        <ul className="flex gap-2">
          {rest.map((photo) => (
            <li key={photo.index} className="size-12 overflow-hidden rounded-md bg-primary-soft">
              <img
                src={photo.signedUrl}
                alt={t("photoAlt", { piece: request.piece })}
                referrerPolicy="no-referrer"
                className="size-full object-cover"
                data-testid="request-photo"
              />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

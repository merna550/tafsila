/** Rules for a public request's photos and measurements: what may be uploaded and what is stored. No I/O. */
import {
  MAX_REQUEST_PHOTO_BYTES,
  MAX_REQUEST_PHOTOS,
  type CreateIncomingRequestInput,
} from "@tafsila/schemas";
import { PHOTO_EXTENSIONS } from "./design-photos";
import { AppError } from "./errors";
import { orderPhotoPrefix } from "./order-photos";

/**
 * Checks the photos a client declares and returns the file extension of each, in order.
 *
 * @param photos - Declared type and size of each photo.
 * @returns The extensions (`jpg`, `png` or `webp`).
 * @throws {AppError} PHOTO_LIMIT_REACHED, PHOTO_TYPE_NOT_ALLOWED or PHOTO_TOO_LARGE.
 */
export function planRequestPhotos(photos: CreateIncomingRequestInput["photos"]): string[] {
  if (photos.length > MAX_REQUEST_PHOTOS) throw new AppError("PHOTO_LIMIT_REACHED");
  return photos.map((photo) => {
    const extension = PHOTO_EXTENSIONS[photo.contentType.toLowerCase()];
    if (!extension) throw new AppError("PHOTO_TYPE_NOT_ALLOWED");
    if (photo.sizeBytes > MAX_REQUEST_PHOTO_BYTES) throw new AppError("PHOTO_TOO_LARGE");
    return extension;
  });
}

/**
 * Keeps only the measurements the client gave.
 *
 * @param measurements - Optional measurements from the form (millimetres).
 * @returns The given values, or null when there are none.
 */
export function givenMeasurements(
  measurements: CreateIncomingRequestInput["measurements"],
): Record<string, number> | null {
  const given = Object.entries(measurements ?? {}).filter(
    (entry): entry is [string, number] => typeof entry[1] === "number",
  );
  return given.length > 0 ? Object.fromEntries(given) : null;
}

/** Millimetres in a centimetre. */
const MM_PER_CM = 10;

/** Order notes may hold 2000 characters (the `orders.notes` check). */
const MAX_ORDER_NOTES = 2000;

/**
 * Builds the destination paths of a request's photos inside the new order's folder, `<owner>/<order>/<n>.<ext>`.
 * The extension comes from the stored source path; anything that is not jpg, png or webp is skipped, so a path
 * written by hand can never reach the order folder.
 *
 * @param ownerId - Workshop owner.
 * @param orderId - The new order.
 * @param requestPaths - Stored paths of the request's photos.
 * @returns Source and target of each photo that may be copied, numbered from 1 in order.
 */
export function orderPhotoTargets(
  ownerId: string,
  orderId: string,
  requestPaths: readonly string[],
): { from: string; to: string }[] {
  const targets: { from: string; to: string }[] = [];
  for (const from of requestPaths) {
    const extension = (from.split("/").pop() ?? "").split(".").pop() ?? "";
    if (!Object.values(PHOTO_EXTENSIONS).includes(extension)) continue;
    targets.push({ from, to: `${orderPhotoPrefix(ownerId, orderId)}${targets.length + 1}.${extension}` });
  }
  return targets;
}

/**
 * The order's notes: the client's note, then the sizes she sent in centimetres (a request cannot become a
 * measurement set because a set needs every measurement, ADR-450).
 *
 * @param note - The client's note.
 * @param measurements - Sizes in millimetres.
 * @returns The text, or null when there is neither.
 */
export function requestOrderNotes(
  note: string | null,
  measurements: Readonly<Record<string, number>> | null,
): string | null {
  const sizes = Object.entries(measurements ?? {})
    .map(([key, mm]) => `${key} ${Math.round(mm) / MM_PER_CM}`)
    .join(", ");
  const text = [note, sizes ? `Sizes sent (cm): ${sizes}` : null].filter(Boolean).join("\n\n");
  return text ? text.slice(0, MAX_ORDER_NOTES) : null;
}

/** Rules for a public request's photos and measurements: what may be uploaded and what is stored. No I/O. */
import {
  MAX_REQUEST_PHOTO_BYTES,
  MAX_REQUEST_PHOTOS,
  type CreateIncomingRequestInput,
} from "@tafsila/schemas";
import { PHOTO_EXTENSIONS } from "./design-photos";
import { AppError } from "./errors";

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

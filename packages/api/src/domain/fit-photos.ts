/** Rules for the two fitting photos of an order (front, back): where they live and which stored paths are trusted. No I/O. */
import { MAX_PHOTO_BYTES, type FitPhotoSlot, type FitPhotoUploadInput } from "@tafsila/schemas";
import { PHOTO_EXTENSIONS } from "./design-photos";
import { AppError } from "./errors";
import { orderPhotoPrefix } from "./order-photos";

/**
 * The object path of a fitting photo, `<ownerId>/<orderId>/fit/<slot>.<ext>`.
 *
 * @param ownerId - Owner.
 * @param orderId - Order.
 * @param slot - Front or back.
 * @param extension - File extension without a dot.
 * @returns The path inside the bucket.
 */
export function fitPhotoPath(
  ownerId: string,
  orderId: string,
  slot: FitPhotoSlot,
  extension: string,
): string {
  return `${orderPhotoPrefix(ownerId, orderId)}fit/${slot}.${extension}`;
}

/**
 * Checks an upload request and decides the path of the photo.
 *
 * @param ownerId - Owner.
 * @param orderId - Order.
 * @param input - Slot, type and size of the photo.
 * @returns The path the photo will live at.
 * @throws {AppError} PHOTO_TYPE_NOT_ALLOWED or PHOTO_TOO_LARGE.
 */
export function planFitPhoto(ownerId: string, orderId: string, input: FitPhotoUploadInput): string {
  const extension = PHOTO_EXTENSIONS[input.contentType.toLowerCase()];
  if (!extension) throw new AppError("PHOTO_TYPE_NOT_ALLOWED");
  if (input.sizeBytes > MAX_PHOTO_BYTES) throw new AppError("PHOTO_TOO_LARGE");
  return fitPhotoPath(ownerId, orderId, input.slot, extension);
}

/**
 * Keeps a stored path only when it is exactly this order's photo of that slot, so a hand-written path to another
 * object is never signed.
 *
 * @param ownerId - Owner.
 * @param orderId - Order.
 * @param slot - Front or back.
 * @param path - Path stored on the order.
 * @returns The path when trusted, else undefined.
 */
export function trustedFitPhotoPath(
  ownerId: string,
  orderId: string,
  slot: FitPhotoSlot,
  path: string | undefined,
): string | undefined {
  if (path === undefined) return undefined;
  const prefix = `${orderPhotoPrefix(ownerId, orderId)}fit/${slot}.`;
  const extension = path.slice(prefix.length);
  return path.startsWith(prefix) && Object.values(PHOTO_EXTENSIONS).includes(extension) ? path : undefined;
}

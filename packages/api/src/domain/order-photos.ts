/** Rules for order photos: what may be uploaded, where it is stored and which stored paths belong to an order. No I/O. */
import { MAX_ORDER_PHOTOS, MAX_PHOTO_BYTES, type OrderPhotoUploadInput } from "@tafsila/schemas";
import { PHOTO_EXTENSIONS } from "./design-photos";
import { AppError } from "./errors";

/**
 * The folder prefix of an order's objects, `<ownerId>/<orderId>/`.
 *
 * @param ownerId - Owner.
 * @param orderId - Order.
 * @returns The prefix every stored path of the order must start with.
 */
export function orderPhotoPrefix(ownerId: string, orderId: string): string {
  return `${ownerId}/${orderId}/`;
}

/**
 * Keeps only the paths inside the order's own folder, so a path written by hand to point at another user's object is never signed.
 *
 * @param ownerId - Owner.
 * @param orderId - Order.
 * @param paths - Paths stored on the order.
 * @returns The trusted paths, order kept.
 */
export function ownOrderPhotoPaths(ownerId: string, orderId: string, paths: readonly string[]): string[] {
  const prefix = orderPhotoPrefix(ownerId, orderId);
  return paths.filter((path) => path.startsWith(prefix) && !path.slice(prefix.length).includes("/"));
}

/**
 * The number to use in the next file name: one more than the largest used now, so a name is never reused after a delete.
 *
 * @param paths - Paths stored on the order.
 * @returns The next file number (1 when empty).
 */
export function nextPhotoNumber(paths: readonly string[]): number {
  const used = paths.map((path) => Number.parseInt((path.split("/").pop() ?? "").split(".")[0] ?? "", 10));
  return Math.max(0, ...used.filter(Number.isFinite)) + 1;
}

/**
 * Checks an upload request and decides the object path of the new photo.
 *
 * @param ownerId - Owner.
 * @param orderId - Order.
 * @param existingPaths - Paths already stored on the order.
 * @param input - The photo to add.
 * @returns The path the photo will live at.
 * @throws {AppError} ORDER_PHOTO_LIMIT, PHOTO_TYPE_NOT_ALLOWED or PHOTO_TOO_LARGE.
 */
export function planOrderPhoto(
  ownerId: string,
  orderId: string,
  existingPaths: readonly string[],
  input: OrderPhotoUploadInput,
): string {
  if (existingPaths.length >= MAX_ORDER_PHOTOS) throw new AppError("ORDER_PHOTO_LIMIT");
  const extension = PHOTO_EXTENSIONS[input.contentType.toLowerCase()];
  if (!extension) throw new AppError("PHOTO_TYPE_NOT_ALLOWED");
  if (input.sizeBytes > MAX_PHOTO_BYTES) throw new AppError("PHOTO_TOO_LARGE");
  return `${orderPhotoPrefix(ownerId, orderId)}${nextPhotoNumber(existingPaths)}.${extension}`;
}

/** Rules for portfolio photos: where an upload lives and which stored paths a workshop may show. No I/O. */
import type { PortfolioUpload } from "@tafsila/schemas";
import { MAX_PHOTO_BYTES } from "@tafsila/schemas";
import { PHOTO_EXTENSIONS } from "./design-photos";
import { AppError } from "./errors";

/** Shape of an uploaded portfolio file name: a uuid and an accepted extension. */
const UPLOAD_NAME = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

/**
 * The folder prefix of a workshop's portfolio uploads, `<ownerId>/portfolio/`.
 *
 * @param ownerId - Owner.
 * @returns The prefix.
 */
export function portfolioPrefix(ownerId: string): string {
  return `${ownerId}/portfolio/`;
}

/**
 * Whether a path is an upload slot of this workshop (its own portfolio folder, one file level).
 *
 * @param ownerId - Owner.
 * @param path - Path sent by the browser.
 * @returns True for `<ownerId>/portfolio/<uuid>.<ext>`.
 */
export function isOwnPortfolioUpload(ownerId: string, path: string): boolean {
  const prefix = portfolioPrefix(ownerId);
  return path.startsWith(prefix) && UPLOAD_NAME.test(path.slice(prefix.length));
}

/**
 * Checks an upload request and decides the object path of the new photo.
 *
 * @param ownerId - Owner.
 * @param newId - Makes the file's uuid.
 * @param input - Type and size of the photo.
 * @returns The path the photo will live at.
 * @throws {AppError} PHOTO_TYPE_NOT_ALLOWED or PHOTO_TOO_LARGE.
 */
export function planPortfolioUpload(
  ownerId: string,
  newId: () => string,
  input: { readonly contentType: string; readonly sizeBytes: number },
): string {
  const extension = PHOTO_EXTENSIONS[input.contentType.toLowerCase()];
  if (!extension) throw new AppError("PHOTO_TYPE_NOT_ALLOWED");
  if (input.sizeBytes > MAX_PHOTO_BYTES) throw new AppError("PHOTO_TOO_LARGE");
  return `${portfolioPrefix(ownerId)}${newId()}.${extension}`;
}

/**
 * Keeps the fields the browser needs of a signed upload.
 *
 * @param path - Object path.
 * @param signed - Storage's answer.
 * @returns The upload target.
 */
export function toPortfolioUpload(
  path: string,
  signed: { readonly signedUrl: string; readonly token: string } | undefined,
): PortfolioUpload {
  return { path, signedUrl: signed?.signedUrl ?? "", token: signed?.token ?? "" };
}

/**
 * The file extension of an object path.
 *
 * @param path - Object path.
 * @returns The extension without a dot (one of jpg, png, webp; `jpg` for anything else).
 */
export function extensionOf(path: string): string {
  const extension = (path.split("/").pop() ?? "").split(".").pop() ?? "";
  return Object.values(PHOTO_EXTENSIONS).includes(extension) ? extension : "jpg";
}

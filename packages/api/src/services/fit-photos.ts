/** Use cases for the two fitting photos of an order (FR-WS-21): add or replace by signed upload, list with signed read URLs and remove one. */
import {
  type FitPhotoSlot,
  type FitPhotosResponse,
  type FitPhotoUpload,
  type FitPhotoUploadInput,
} from "@tafsila/schemas";
import { AppError, NotFoundError } from "../domain/errors";
import { planFitPhoto, trustedFitPhotoPath } from "../domain/fit-photos";
import type { FitCorrectionRepository } from "../ports/fit-correction-repository";
import type { OrderRepository } from "../ports/order-repository";
import type { PhotoStorage } from "../ports/photo-storage";
import type { AuthContext } from "../ports/token-verifier";
import { PHOTO_READ_URL_SECONDS } from "./list-photos";

/** Both slots, in the order the screen shows them. */
const SLOTS: readonly FitPhotoSlot[] = ["front", "back"];

/** Ports the fitting photo use cases need. */
export interface FitPhotoDeps {
  readonly orders: OrderRepository;
  readonly fitCorrections: FitCorrectionRepository;
  readonly orderPhotoStorage: PhotoStorage;
}

/**
 * Reads the trusted fitting photo paths of an order.
 *
 * @param deps - Repository.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @returns The trusted path of each slot that has one.
 * @throws {NotFoundError} When the order is missing or not the caller's.
 */
async function trustedPaths(deps: Pick<FitPhotoDeps, "fitCorrections">, ctx: AuthContext, orderId: string) {
  const stored = await deps.fitCorrections.getPhotoPaths(ctx, orderId);
  if (!stored) throw new NotFoundError("order");
  // The folder belongs to the order's workshop, which is the caller's own only until teams exist (#442).
  const photos = SLOTS.flatMap((slot) => {
    const path = trustedFitPhotoPath(stored.ownerId, orderId, slot, stored.paths[slot]);
    return path ? [{ slot, path }] : [];
  });
  return { ownerId: stored.ownerId, photos };
}

/**
 * Signs an upload for one fitting photo and records its path; a new photo replaces the one in that slot.
 *
 * @param deps - Orders, repository and storage.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @param input - Slot, type and size of the photo.
 * @returns The signed upload.
 * @throws {NotFoundError} When the order is missing or the caller may not edit it.
 * @throws {AppError} PHOTO_TYPE_NOT_ALLOWED or PHOTO_TOO_LARGE.
 */
export async function createFitPhotoUpload(
  deps: FitPhotoDeps,
  ctx: AuthContext,
  orderId: string,
  input: FitPhotoUploadInput,
): Promise<FitPhotoUpload> {
  if (!(await deps.orders.canEdit(ctx, orderId))) throw new NotFoundError("order");
  const { ownerId, photos } = await trustedPaths(deps, ctx, orderId);
  const path = planFitPhoto(ownerId, orderId, input);
  const old = photos.find((photo) => photo.slot === input.slot);
  const [signed] = await deps.orderPhotoStorage.createUploadUrls([path]);
  if (!(await deps.fitCorrections.setPhotoPath(ctx, orderId, input.slot, path)))
    throw new NotFoundError("order");
  // The old object goes only after the new path is recorded, so a failure never leaves the order pointing at a removed file.
  if (old && old.path !== path) await deps.orderPhotoStorage.remove([old.path]);
  return { slot: input.slot, path, signedUrl: signed?.signedUrl ?? "", token: signed?.token ?? "" };
}

/**
 * Lists the fitting photos whose object exists, with signed read URLs valid for 5 minutes.
 *
 * @param deps - Repository and storage.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @returns The photos, front first.
 * @throws {NotFoundError} When the order is missing or not the caller's.
 */
export async function listFitPhotos(
  deps: FitPhotoDeps,
  ctx: AuthContext,
  orderId: string,
): Promise<FitPhotosResponse> {
  const { photos: paths } = await trustedPaths(deps, ctx, orderId);
  const signed = await deps.orderPhotoStorage.signedReadUrls(
    paths.map((photo) => photo.path),
    PHOTO_READ_URL_SECONDS,
  );
  const urls = new Map(signed.map(({ path, url }) => [path, url]));
  return {
    photos: paths.flatMap(({ slot, path }) => {
      const url = urls.get(path);
      return url ? [{ slot, path, url }] : [];
    }),
  };
}

/**
 * Removes the photo of a slot: the object first, then its path, so a storage failure can be repeated.
 *
 * @param deps - Orders, repository and storage.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @param slot - Front or back.
 * @throws {NotFoundError} When the order is missing or the caller may not edit it.
 * @throws {AppError} FIT_PHOTO_NOT_FOUND when the slot has no photo.
 */
export async function deleteFitPhoto(
  deps: FitPhotoDeps,
  ctx: AuthContext,
  orderId: string,
  slot: FitPhotoSlot,
): Promise<void> {
  if (!(await deps.orders.canEdit(ctx, orderId))) throw new NotFoundError("order");
  const target = (await trustedPaths(deps, ctx, orderId)).photos.find((photo) => photo.slot === slot);
  if (!target) throw new AppError("FIT_PHOTO_NOT_FOUND");
  await deps.orderPhotoStorage.remove([target.path]);
  await deps.fitCorrections.setPhotoPath(ctx, orderId, slot, null);
}

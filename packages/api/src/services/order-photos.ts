/** Use cases for order photos (FR-WS-17): add by signed upload, list with signed read URLs and remove one. */
import type { OrderPhotoUpload, OrderPhotoUploadInput, OrderPhotosResponse } from "@tafsila/schemas";
import { AppError, NotFoundError } from "../domain/errors";
import { ownOrderPhotoPaths, planOrderPhoto } from "../domain/order-photos";
import type { OrderRepository } from "../ports/order-repository";
import type { PhotoStorage } from "../ports/photo-storage";
import type { AuthContext } from "../ports/token-verifier";
import { PHOTO_READ_URL_SECONDS } from "./list-photos";

/** Ports the order photo use cases need. */
export interface OrderPhotoDeps {
  readonly orders: OrderRepository;
  readonly orderPhotoStorage: PhotoStorage;
}

/**
 * Reads the trusted photo paths of an order.
 *
 * @param deps - Order repository.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @returns The paths inside the order's folder.
 * @throws {NotFoundError} When the order is missing or not the caller's.
 */
async function trustedPaths(deps: Pick<OrderPhotoDeps, "orders">, ctx: AuthContext, orderId: string) {
  const stored = await deps.orders.getPhotoPaths(ctx, orderId);
  if (!stored) throw new NotFoundError("order");
  return ownOrderPhotoPaths(ctx.userId, orderId, stored);
}

/**
 * Signs an upload for one new photo and records its path (the browser then uploads the file).
 *
 * @param deps - Order repository and photo storage.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @param input - Type and size of the photo.
 * @returns The signed upload and the photo's position.
 * @throws {NotFoundError} When the order is missing or not the caller's.
 * @throws {AppError} ORDER_PHOTO_LIMIT, PHOTO_TYPE_NOT_ALLOWED or PHOTO_TOO_LARGE.
 */
export async function createOrderPhotoUpload(
  deps: OrderPhotoDeps,
  ctx: AuthContext,
  orderId: string,
  input: OrderPhotoUploadInput,
): Promise<OrderPhotoUpload> {
  const existing = await trustedPaths(deps, ctx, orderId);
  const path = planOrderPhoto(ctx.userId, orderId, existing, input);
  const [signed] = await deps.orderPhotoStorage.createUploadUrls([path]);
  if (!(await deps.orders.setPhotoPaths(ctx, orderId, [...existing, path]))) throw new NotFoundError("order");
  return { index: existing.length, path, signedUrl: signed?.signedUrl ?? "", token: signed?.token ?? "" };
}

/**
 * Lists the photos whose object exists, with signed read URLs valid for 5 minutes.
 *
 * @param deps - Order repository and photo storage.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @returns The photos in order; `index` is the position to use with delete.
 * @throws {NotFoundError} When the order is missing or not the caller's.
 */
export async function listOrderPhotos(
  deps: OrderPhotoDeps,
  ctx: AuthContext,
  orderId: string,
): Promise<OrderPhotosResponse> {
  const paths = await trustedPaths(deps, ctx, orderId);
  const signed = await deps.orderPhotoStorage.signedReadUrls(paths, PHOTO_READ_URL_SECONDS);
  const urls = new Map(signed.map(({ path, url }) => [path, url]));
  return {
    photos: paths.flatMap((path, index) => {
      const url = urls.get(path);
      return url ? [{ index, path, url }] : [];
    }),
  };
}

/**
 * Removes the photo at a position: the object first, then its path, so a storage failure can be repeated.
 *
 * @param deps - Order repository and photo storage.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @param index - 0-based position in the order's list.
 * @throws {NotFoundError} When the order is missing or not the caller's.
 * @throws {AppError} ORDER_PHOTO_NOT_FOUND when there is no photo at that position.
 */
export async function deleteOrderPhoto(
  deps: OrderPhotoDeps,
  ctx: AuthContext,
  orderId: string,
  index: number,
): Promise<void> {
  const paths = await trustedPaths(deps, ctx, orderId);
  const target = paths[index];
  if (target === undefined) throw new AppError("ORDER_PHOTO_NOT_FOUND");
  await deps.orderPhotoStorage.remove([target]);
  await deps.orders.setPhotoPaths(ctx, orderId, paths.toSpliced(index, 1));
}

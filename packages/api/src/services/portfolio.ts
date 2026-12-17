/** Use cases for the portfolio (FR-WS-17): list, add a delivered order's photo or an upload, remove, reorder, pick candidates and the public read. */
import {
  MAX_PORTFOLIO_ITEMS,
  type AddPortfolioItemInput,
  type PortfolioCandidatesResponse,
  type PortfolioItem,
  type PortfolioResponse,
  type PortfolioUpload,
  type PublicWorkshop,
} from "@tafsila/schemas";
import { AppError, NotFoundError, ValidationError } from "../domain/errors";
import { ownOrderPhotoPaths } from "../domain/order-photos";
import {
  extensionOf,
  isOwnPortfolioUpload,
  planPortfolioUpload,
  portfolioPrefix,
  toPortfolioUpload,
} from "../domain/portfolio";
import type { OrderRepository } from "../ports/order-repository";
import type { PhotoStorage } from "../ports/photo-storage";
import type { PortfolioRepository, PortfolioRow } from "../ports/portfolio-repository";
import type { AuthContext } from "../ports/token-verifier";
import { PHOTO_READ_URL_SECONDS } from "./list-photos";

/** Ports the portfolio use cases need. */
export interface PortfolioDeps {
  readonly portfolio: PortfolioRepository;
  readonly orders: OrderRepository;
  readonly orderPhotoStorage: PhotoStorage;
  readonly newId: () => string;
}

/**
 * Signs the read URLs of some rows; rows whose object is gone are left out.
 *
 * @param storage - Order photo storage (portfolio uploads share its bucket).
 * @param rows - Stored items.
 * @returns A path to URL map.
 */
async function signedUrls(storage: PhotoStorage, rows: readonly { readonly photoPath: string }[]) {
  const signed = await storage.signedReadUrls(
    rows.map((row) => row.photoPath),
    PHOTO_READ_URL_SECONDS,
  );
  return new Map(signed.map(({ path, url }) => [path, url]));
}

/**
 * Lists the caller's portfolio with signed read URLs (5 minutes).
 *
 * @param deps - Portfolio repository and photo storage.
 * @param ctx - Verified caller.
 * @returns The items in order whose object exists.
 */
export async function listPortfolio(deps: PortfolioDeps, ctx: AuthContext): Promise<PortfolioResponse> {
  const rows = await deps.portfolio.list(ctx);
  const urls = await signedUrls(deps.orderPhotoStorage, rows);
  return {
    items: rows.flatMap((row): PortfolioItem[] => {
      const url = urls.get(row.photoPath);
      return url
        ? [{ id: row.id, orderId: row.orderId, caption: row.caption, position: row.position, url }]
        : [];
    }),
  };
}

/**
 * Lists the caller's delivered orders with photos (title and photos only, never the client).
 *
 * @param deps - Portfolio repository and photo storage.
 * @param ctx - Verified caller.
 * @returns The orders to pick from.
 */
export async function listPortfolioCandidates(
  deps: PortfolioDeps,
  ctx: AuthContext,
): Promise<PortfolioCandidatesResponse> {
  const orders = await deps.portfolio.candidates(ctx);
  const trusted = orders.map((order) => ({
    ...order,
    photoPaths: ownOrderPhotoPaths(ctx.userId, order.orderId, order.photoPaths),
  }));
  const urls = await signedUrls(
    deps.orderPhotoStorage,
    trusted.flatMap((order) => order.photoPaths.map((photoPath) => ({ photoPath }))),
  );
  return {
    orders: trusted.flatMap((order) => {
      const photos = order.photoPaths.flatMap((path, index) => {
        const url = urls.get(path);
        return url ? [{ index, url }] : [];
      });
      return photos.length === 0 ? [] : [{ orderId: order.orderId, title: order.title, photos }];
    }),
  };
}

/**
 * Signs an upload for one new portfolio photo (the browser then uploads the file and adds the item).
 *
 * @param deps - Photo storage and id source.
 * @param ctx - Verified caller.
 * @param input - Type and size of the photo.
 * @returns The signed upload.
 * @throws {AppError} PHOTO_TYPE_NOT_ALLOWED, PHOTO_TOO_LARGE or PORTFOLIO_LIMIT (24 files already in the folder).
 */
export async function createPortfolioUpload(
  deps: Pick<PortfolioDeps, "orderPhotoStorage" | "newId">,
  ctx: AuthContext,
  input: { readonly contentType: string; readonly sizeBytes: number },
): Promise<PortfolioUpload> {
  const path = planPortfolioUpload(ctx.userId, deps.newId, input);
  // Files in the folder count whether or not an item points at them, so unused uploads cannot pile up past the limit.
  if (
    (await deps.orderPhotoStorage.countFiles(portfolioPrefix(ctx.userId).slice(0, -1))) >= MAX_PORTFOLIO_ITEMS
  ) {
    throw new AppError("PORTFOLIO_LIMIT");
  }
  const [signed] = await deps.orderPhotoStorage.createUploadUrls([path]);
  return toPortfolioUpload(path, signed);
}

/**
 * Finds the object path an add request points at, checking it belongs to the caller.
 *
 * @param deps - Orders and photo storage.
 * @param ctx - Verified caller.
 * @param input - The add request.
 * @returns The order id (null for an upload) and the object path.
 * @throws {NotFoundError} When the order is missing, not the caller's or not delivered.
 * @throws {AppError} ORDER_PHOTO_NOT_FOUND or PHOTO_NOT_FOUND when the photo does not exist.
 * @throws {ValidationError} When an upload path is not one of the caller's upload slots.
 */
async function resolvePhoto(
  deps: Pick<PortfolioDeps, "orders" | "orderPhotoStorage" | "newId">,
  ctx: AuthContext,
  input: AddPortfolioItemInput,
): Promise<{ orderId: string | null; photoPath: string }> {
  if (input.source === "upload") {
    if (!isOwnPortfolioUpload(ctx.userId, input.path))
      throw new ValidationError({ path: "Not an upload slot" });
    if ((await deps.orderPhotoStorage.signedReadUrls([input.path], PHOTO_READ_URL_SECONDS)).length === 0) {
      throw new AppError("PHOTO_NOT_FOUND");
    }
    return { orderId: null, photoPath: input.path };
  }
  const order = await deps.orders.get(ctx, input.orderId);
  if (!order || order.stage !== "delivered") throw new NotFoundError("order");
  const stored = (await deps.orders.getPhotoPaths(ctx, input.orderId)) ?? [];
  const source = ownOrderPhotoPaths(ctx.userId, input.orderId, stored)[input.photoIndex];
  if (source === undefined) throw new AppError("ORDER_PHOTO_NOT_FOUND");
  // The portfolio gets its own copy: the public URL shows no order id and the item outlives the order's photo.
  const photoPath = `${portfolioPrefix(ctx.userId)}${deps.newId()}.${extensionOf(source)}`;
  await deps.orderPhotoStorage.copy(source, photoPath);
  return { orderId: input.orderId, photoPath };
}

/**
 * Adds a photo to the portfolio. The owner's confirmation is part of the validated input (`confirmed: true`).
 *
 * @param deps - Portfolio, orders and photo storage.
 * @param ctx - Verified caller.
 * @param input - Validated add request.
 * @returns The new item with a read URL.
 * @throws {AppError} PORTFOLIO_LIMIT, PORTFOLIO_DUPLICATE, ORDER_PHOTO_NOT_FOUND or PHOTO_NOT_FOUND.
 * @throws {NotFoundError} When the order is not the caller's delivered order.
 */
export async function addPortfolioItem(
  deps: PortfolioDeps,
  ctx: AuthContext,
  input: AddPortfolioItemInput,
): Promise<PortfolioItem> {
  // Refuse before copying anything: a full portfolio or a photo already in it costs no storage.
  const held = await deps.portfolio.list(ctx);
  if (held.length >= MAX_PORTFOLIO_ITEMS) throw new AppError("PORTFOLIO_LIMIT");
  if (input.source === "upload" && held.some((item) => item.photoPath === input.path)) {
    throw new AppError("PORTFOLIO_DUPLICATE");
  }
  const { orderId, photoPath } = await resolvePhoto(deps, ctx, input);
  let row: PortfolioRow;
  try {
    row = await deps.portfolio.add(ctx, { orderId, photoPath, caption: input.caption });
  } catch (error) {
    // A copy made for this request has no item: remove it (an upload may belong to an item, so it stays).
    if (input.source === "order") await deps.orderPhotoStorage.remove([photoPath]).catch(() => undefined);
    throw error;
  }
  const url = (await signedUrls(deps.orderPhotoStorage, [row])).get(row.photoPath) ?? "";
  return { id: row.id, orderId: row.orderId, caption: row.caption, position: row.position, url };
}

/**
 * Removes an item and its photo copy (the order's own photo is untouched).
 *
 * @param deps - Portfolio and photo storage.
 * @param ctx - Verified caller.
 * @param id - Item id.
 * @throws {NotFoundError} When the item is missing or not the caller's.
 */
export async function removePortfolioItem(
  deps: Pick<PortfolioDeps, "portfolio" | "orderPhotoStorage">,
  ctx: AuthContext,
  id: string,
): Promise<void> {
  const row = (await deps.portfolio.list(ctx)).find((item) => item.id === id);
  if (!row) throw new NotFoundError("portfolio item");
  // The object first: when storage fails the item stays and the delete can be repeated; no orphan file is left behind.
  await deps.orderPhotoStorage.remove([row.photoPath]);
  if (!(await deps.portfolio.remove(ctx, id))) throw new NotFoundError("portfolio item");
}

/**
 * Rewrites the order of the portfolio.
 *
 * @param deps - Portfolio repository.
 * @param ctx - Verified caller.
 * @param ids - Every item id once, in the new order.
 * @throws {ValidationError} When the ids are not exactly the caller's items.
 */
export async function reorderPortfolio(
  deps: Pick<PortfolioDeps, "portfolio">,
  ctx: AuthContext,
  ids: readonly string[],
): Promise<void> {
  if (
    new Set(ids).size !== ids.length ||
    ids.length > MAX_PORTFOLIO_ITEMS ||
    !(await deps.portfolio.reorder(ctx, ids))
  ) {
    throw new ValidationError({ ids: "Must list every portfolio item once" });
  }
}

/**
 * Reads the signed public items of a workshop (the card's portfolio): id, URL and caption, nothing else.
 *
 * @param deps - Portfolio repository and photo storage.
 * @param slug - A valid slug of a workshop whose link is on.
 * @returns The public portfolio, objects that are gone left out.
 */
export async function publicPortfolio(
  deps: Pick<PortfolioDeps, "portfolio" | "orderPhotoStorage">,
  slug: string,
): Promise<PublicWorkshop["portfolio"]> {
  const rows = await deps.portfolio.publicBySlug(slug);
  const urls = await signedUrls(deps.orderPhotoStorage, rows);
  return rows.flatMap((row) => {
    const url = urls.get(row.photoPath);
    return url ? [{ id: row.id, url, caption: row.caption }] : [];
  });
}

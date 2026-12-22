/** Owner side of the public request link (FR-WS-19): list the requests with signed photo URLs, accept one into an order, decline one. */
import type {
  AcceptRequestInput,
  AcceptRequestResponse,
  IncomingRequest,
  ListRequestsQuery,
  ListRequestsResponse,
} from "@tafsila/schemas";
import { AppError, NotFoundError } from "../domain/errors";
import { orderPhotoTargets, requestOrderNotes } from "../domain/incoming-request";
import { ownOrderPhotoPaths } from "../domain/order-photos";
import type { IncomingRequestRepository, OwnerRequest } from "../ports/incoming-request-repository";
import type { OrderRepository } from "../ports/order-repository";
import type { PhotoStorage } from "../ports/photo-storage";
import type { AuthContext } from "../ports/token-verifier";
import { PHOTO_READ_URL_SECONDS } from "./list-photos";

/** Ports the owner side needs. */
export interface IncomingRequestReviewDeps {
  readonly incomingRequests: IncomingRequestRepository;
  readonly orders: OrderRepository;
  readonly requestPhotoStorage: PhotoStorage;
  readonly orderPhotoStorage: PhotoStorage;
}

/**
 * Loads a request of the caller that is still new.
 *
 * @param deps - Request repository.
 * @param ctx - Verified caller.
 * @param id - Request id.
 * @returns The request.
 * @throws {NotFoundError} When missing or not the caller's.
 * @throws {AppError} REQUEST_ALREADY_HANDLED when it is accepted or declined.
 */
async function newRequest(
  deps: Pick<IncomingRequestReviewDeps, "incomingRequests">,
  ctx: AuthContext,
  id: string,
): Promise<OwnerRequest> {
  const request = await deps.incomingRequests.getForOwner(ctx, id);
  if (!request) throw new NotFoundError("request");
  if (request.status !== "new") throw new AppError("REQUEST_ALREADY_HANDLED");
  return request;
}

/**
 * Drops the stored photo paths and the photos of a request.
 *
 * @param request - Request as stored.
 * @returns The fields the API shows, without photos.
 */
function withoutPaths(request: OwnerRequest): Omit<IncomingRequest, "photos"> {
  return {
    id: request.id,
    name: request.name,
    phone: request.phone,
    piece: request.piece,
    note: request.note,
    neededBy: request.neededBy,
    measurements: request.measurements,
    status: request.status,
    createdAt: request.createdAt,
  };
}

/**
 * Lists the caller's requests, newest first. Photos carry 5-minute signed read URLs only; a storage path never leaves the API,
 * and if signing fails the requests still come without photos.
 *
 * @param deps - Request repository and request photo storage.
 * @param ctx - Verified caller.
 * @param query - Status filter and paging.
 * @returns One page and the count of new requests.
 */
export async function listIncomingRequests(
  deps: Pick<IncomingRequestReviewDeps, "incomingRequests" | "requestPhotoStorage">,
  ctx: AuthContext,
  query: ListRequestsQuery,
): Promise<ListRequestsResponse> {
  const page = await deps.incomingRequests.listForOwner(ctx, query);
  const trusted = page.items.map((item) => ownOrderPhotoPaths(ctx.userId, item.id, item.photoPaths));
  const signed = await deps.requestPhotoStorage
    .signedReadUrls(trusted.flat(), PHOTO_READ_URL_SECONDS)
    .catch(() => []);
  const urls = new Map(signed.map(({ path, url }) => [path, url]));
  const items = page.items.map((item, position): IncomingRequest => {
    const photos = (trusted[position] ?? []).flatMap((path, index) => {
      const signedUrl = urls.get(path);
      return signedUrl ? [{ index, signedUrl }] : [];
    });
    return { ...withoutPaths(item), photos };
  });
  return { items, total: page.total, newCount: page.newCount };
}

/**
 * Copies the request's photos into the new order's folder, records them on the order and clears the request folder.
 * Never throws: the order already exists, so a failure only turns `photosCopied` false (ADR-441: no 500 after a commit).
 *
 * @param deps - Storages and order repository.
 * @param ctx - Verified caller.
 * @param request - The accepted request.
 * @param orderId - The new order.
 * @returns True when every photo came along.
 */
async function copyPhotos(
  deps: IncomingRequestReviewDeps,
  ctx: AuthContext,
  request: OwnerRequest,
  orderId: string,
): Promise<boolean> {
  const sources = ownOrderPhotoPaths(ctx.userId, request.id, request.photoPaths);
  const targets = orderPhotoTargets(ctx.userId, orderId, sources);
  const copied: string[] = [];
  for (const { from, to } of targets) {
    try {
      await deps.requestPhotoStorage.copy(from, to, deps.orderPhotoStorage);
      copied.push(to);
    } catch {
      // A photo the client never finished uploading is simply missing; the rest still comes along.
    }
  }
  try {
    if (copied.length > 0) await deps.orders.setPhotoPaths(ctx, orderId, copied);
    if (copied.length === targets.length) await deps.requestPhotoStorage.removeFolder(ctx.userId, request.id);
  } catch {
    return false;
  }
  return copied.length === targets.length;
}

/**
 * Accepts a new request: one transaction creates (or reuses by phone) the client and the order at "waiting for deposit",
 * then the photos are copied. A second accept is refused.
 *
 * @param deps - Request repository, order repository and both photo storages.
 * @param ctx - Verified caller; the owner comes from here.
 * @param id - Request id.
 * @param input - Price, deposit and due date.
 * @returns The new order and client, and whether the photos came along.
 * @throws {NotFoundError} When the request is missing or not the caller's.
 * @throws {AppError} REQUEST_ALREADY_HANDLED when it is no longer new.
 */
export async function acceptIncomingRequest(
  deps: IncomingRequestReviewDeps,
  ctx: AuthContext,
  id: string,
  input: AcceptRequestInput,
): Promise<AcceptRequestResponse> {
  const request = await newRequest(deps, ctx, id);
  const accepted = await deps.incomingRequests.accept(ctx, id, {
    pricePiastres: input.pricePiastres,
    depositPiastres: input.depositPaidPiastres ?? 0,
    dueDate: input.dueDate ?? null,
    notes: requestOrderNotes(request.note, request.measurements),
  });
  if (!accepted) throw new NotFoundError("request");
  return { ...accepted, photosCopied: await copyPhotos(deps, ctx, request, accepted.orderId) };
}

/**
 * Declines a new request; the row and its photos stay until the 30-day cleanup deletes them. No message is sent.
 *
 * @param deps - Request repository.
 * @param ctx - Verified caller.
 * @param id - Request id.
 * @throws {NotFoundError} When the request is missing or not the caller's.
 * @throws {AppError} REQUEST_ALREADY_HANDLED when it is no longer new.
 */
export async function declineIncomingRequest(
  deps: Pick<IncomingRequestReviewDeps, "incomingRequests">,
  ctx: AuthContext,
  id: string,
): Promise<void> {
  await newRequest(deps, ctx, id);
  if (!(await deps.incomingRequests.decline(ctx, id))) throw new AppError("REQUEST_ALREADY_HANDLED");
}

/** Use cases of the client approval (FR-WS-20): the workshop makes a link; the client reads it, approves or leaves a note without an account. */
import {
  isValidApprovalToken,
  type ApprovalNoteInput,
  type ApprovalSnapshot,
  type ApprovalStatusResponse,
  type ChangeRequestInput,
  type Order,
  type OrderApprovalLink,
  type OrderApprovalState,
  type PublicApproval,
  type StoredApprovalSnapshot,
} from "@tafsila/schemas";
import { hashApprovalToken, newApprovalToken } from "../domain/approval-token";
import { AppError, NotFoundError } from "../domain/errors";
import { ownOrderPhotoPaths } from "../domain/order-photos";
import type { Clock } from "../ports/clock";
import type { PatternVersionRepository } from "../ports/pattern-version-repository";
import type { OrderApprovalRepository } from "../ports/order-approval-repository";
import type { OrderRepository } from "../ports/order-repository";
import type { PhotoStorage } from "../ports/photo-storage";
import type { StockRepository } from "../ports/stock-repository";
import type { AuthContext } from "../ports/token-verifier";
import { PHOTO_READ_URL_SECONDS } from "./list-photos";
import { assertStockItemUsable } from "./order-stock-items";

/** Ports the approval use cases need. */
export interface OrderApprovalDeps {
  readonly orders: OrderRepository;
  readonly orderApprovals: OrderApprovalRepository;
  readonly versions: PatternVersionRepository;
  readonly stock: StockRepository;
  readonly orderPhotoStorage: PhotoStorage;
  readonly clock: Clock;
  /** Whether public links are served at all (REQUEST_LINK_PUBLIC_ENABLED). */
  readonly requestLinkPublicEnabled: boolean;
  /** Start of every link (APP_URL). */
  readonly appUrl: string;
}

/**
 * Hashes a token from the URL, or refuses it the same way a wrong link is refused: a switch that is off, a malformed token
 * and an unknown one all look alike (no enumeration).
 *
 * @param deps - The public switch.
 * @param token - Text from the URL.
 * @returns The SHA-256 hex.
 * @throws {NotFoundError} When the links are off or the text is not a token.
 */
async function hashOrRefuse(
  deps: Pick<OrderApprovalDeps, "requestLinkPublicEnabled">,
  token: string,
): Promise<string> {
  if (!deps.requestLinkPublicEnabled || !isValidApprovalToken(token)) throw new NotFoundError("approval");
  return hashApprovalToken(token);
}

/**
 * Makes the approval link of an order (the older link stops working). The token is in the returned URL only; the database
 * keeps its hash.
 *
 * @param deps - Orders, approvals, clock, the public switch and the app address.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @returns The URL and its expiry.
 * @throws {NotFoundError} When the links are off, or the order is missing or the caller may not edit it.
 * @throws {AppError} ORDER_ALREADY_APPROVED when the live link is approved.
 */
export async function createOrderApproval(
  deps: OrderApprovalDeps,
  ctx: AuthContext,
  orderId: string,
): Promise<OrderApprovalLink> {
  if (!deps.requestLinkPublicEnabled) throw new NotFoundError("approval");
  // Making a link freezes the order's spec and may move its stage, so it needs the same permission as editing the order.
  if (!(await deps.orders.canEdit(ctx, orderId))) throw new NotFoundError("order");
  // An approved order changes only through a change request: a plain new link would silently void her approval.
  if ((await deps.orders.get(ctx, orderId))?.approvalStatus === "approved") {
    throw new AppError("ORDER_ALREADY_APPROVED");
  }
  const token = newApprovalToken();
  const created = await deps.orderApprovals.create(
    orderId,
    ctx.userId,
    await hashApprovalToken(token),
    deps.clock.now(),
  );
  if (!created) throw new NotFoundError("order");
  return { url: `${deps.appUrl}/a/${token}`, expiresAt: created.expiresAt.toISOString(), status: "sent" };
}

/**
 * Reads the link for the client's page: the frozen snapshot, the workshop's name and a 5 minute photo URL. The first read marks it opened.
 *
 * @param deps - Approvals, photo storage, clock and the public switch.
 * @param token - Token from the URL.
 * @returns What the page shows, and nothing else.
 * @throws {NotFoundError} For a wrong, malformed, expired or superseded link (all alike).
 */
export async function readPublicApproval(deps: OrderApprovalDeps, token: string): Promise<PublicApproval> {
  const opened = await deps.orderApprovals.open(await hashOrRefuse(deps, token), deps.clock.now());
  if (!opened) throw new NotFoundError("approval");
  const { photoPath, ...shown } = opened.snapshot;
  const trusted = photoPath ? ownOrderPhotoPaths(opened.ownerId, opened.orderId, [photoPath]) : [];
  // A photo that cannot be signed must not fail the page (and invite retries): the page shows the specs without it.
  const signed = trusted.length
    ? await deps.orderPhotoStorage.signedReadUrls(trusted, PHOTO_READ_URL_SECONDS).catch(() => [])
    : [];
  return {
    workshopName: opened.workshopName,
    status: opened.status,
    snapshot: shown,
    photoUrl: signed[0]?.url ?? null,
  };
}

/**
 * Approves the spec. Approving again answers the same and changes nothing; the order moves to measuring once.
 *
 * @param deps - Approvals, clock and the public switch.
 * @param token - Token from the URL.
 * @returns `approved`.
 * @throws {NotFoundError} For a wrong, malformed, expired or superseded link.
 */
export async function approvePublicApproval(
  deps: OrderApprovalDeps,
  token: string,
): Promise<ApprovalStatusResponse> {
  const status = await deps.orderApprovals.approve(await hashOrRefuse(deps, token), deps.clock.now());
  if (!status) throw new NotFoundError("approval");
  return { status };
}

/**
 * Stores the client's note (the last one wins; an approved link ignores it).
 *
 * @param deps - Approvals, clock and the public switch.
 * @param token - Token from the URL.
 * @param input - The note text.
 * @returns The state after the call.
 * @throws {NotFoundError} For a wrong, malformed, expired or superseded link.
 */
export async function notePublicApproval(
  deps: OrderApprovalDeps,
  token: string,
  input: ApprovalNoteInput,
): Promise<ApprovalStatusResponse> {
  const status = await deps.orderApprovals.addNote(
    await hashOrRefuse(deps, token),
    input.text,
    deps.clock.now(),
  );
  if (!status) throw new NotFoundError("approval");
  return { status };
}

/**
 * The fields of the order that no longer match what the client was shown.
 *
 * @param order - The order as it is now.
 * @param shown - The frozen snapshot.
 * @returns The names of the fields that differ.
 */
function driftOf(order: Order, shown: StoredApprovalSnapshot): OrderApprovalState["drift"] {
  const drift: OrderApprovalState["drift"] = [];
  if (order.pricePiastres !== shown.pricePiastres) drift.push("pricePiastres");
  if (order.dueDate !== shown.dueDate) drift.push("dueDate");
  if (order.fabricNote !== shown.fabricNote) drift.push("fabricNote");
  if (order.liningNote !== shown.liningNote) drift.push("liningNote");
  return drift;
}

/**
 * The snapshot without the internal photo path (the same rows the client sees).
 *
 * @param stored - The stored snapshot.
 * @returns The rows shown.
 */
function shownSnapshot(stored: StoredApprovalSnapshot): ApprovalSnapshot {
  return {
    title: stored.title,
    garmentType: stored.garmentType,
    fabricNote: stored.fabricNote,
    liningNote: stored.liningNote,
    measurementsOn: stored.measurementsOn,
    pricePiastres: stored.pricePiastres,
    depositPiastres: stored.depositPiastres,
    dueDate: stored.dueDate,
  };
}

/**
 * Reads the live approval link of an order for the workshop: its state, times, the client's note and what changed on the
 * order since. The token and its hash are never part of it.
 *
 * @param deps - Orders and approvals.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @returns The state.
 * @throws {NotFoundError} When the order is missing, not the caller's, or has no live link.
 */
export async function getOrderApproval(
  deps: Pick<OrderApprovalDeps, "orders" | "orderApprovals">,
  ctx: AuthContext,
  orderId: string,
): Promise<OrderApprovalState> {
  const order = await deps.orders.get(ctx, orderId);
  const link = order && (await deps.orderApprovals.read(ctx, orderId));
  if (!order || !link) throw new NotFoundError("approval");
  return {
    status: link.status,
    createdAt: link.createdAt.toISOString(),
    expiresAt: link.expiresAt.toISOString(),
    openedAt: link.openedAt?.toISOString() ?? null,
    notedAt: link.notedAt?.toISOString() ?? null,
    approvedAt: link.approvedAt?.toISOString() ?? null,
    note: link.note,
    snapshot: shownSnapshot(link.snapshot),
    drift: driftOf(order, link.snapshot),
  };
}

/**
 * Checks that an order may take a change request: it is approved and the new price still covers what was paid.
 *
 * @param order - The order as it is now.
 * @param input - The request.
 * @throws {AppError} CHANGE_REQUEST_NOT_NEEDED or ORDER_PAID_TOO_HIGH.
 */
function assertCanChange(order: Order, input: ChangeRequestInput): void {
  if (order.approvalStatus !== "approved") throw new AppError("CHANGE_REQUEST_NOT_NEEDED");
  const price = input.changes.pricePiastres;
  if (price !== undefined && price < order.paidPiastres) throw new AppError("ORDER_PAID_TOO_HIGH");
}

/**
 * The design of the pattern version a request links, or null when it links none.
 *
 * @param deps - Pattern versions.
 * @param ctx - Verified caller.
 * @param input - The request.
 * @returns The design id or null.
 * @throws {NotFoundError} When the version is missing or not the caller's.
 */
async function designOfChange(
  deps: Pick<OrderApprovalDeps, "versions">,
  ctx: AuthContext,
  input: ChangeRequestInput,
): Promise<string | null> {
  const versionId = input.changes.patternVersionId;
  if (!versionId) return null;
  const version = await deps.versions.get(ctx, versionId);
  if (!version) throw new NotFoundError("pattern version");
  return version.designId;
}

/**
 * Changes an approved order through a change request: applies the changes, logs the difference with the reason and makes a new
 * link (the approved one stops working). The token is in the returned URL only.
 *
 * @param deps - Orders, versions, approvals, clock, the public switch and the app address.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @param input - The reason and the changes.
 * @returns The new link.
 * @throws {NotFoundError} When links are off, the order or the version is missing or not the caller's.
 * @throws {AppError} CHANGE_REQUEST_NOT_NEEDED when the order is not approved; ORDER_PAID_TOO_HIGH when the price would fall below what was paid; STOCK_ITEM_NOT_FOUND or STOCK_ITEM_ARCHIVED for a stock link.
 */
export async function createChangeRequest(
  deps: OrderApprovalDeps,
  ctx: AuthContext,
  orderId: string,
  input: ChangeRequestInput,
): Promise<OrderApprovalLink> {
  if (!deps.requestLinkPublicEnabled) throw new NotFoundError("approval");
  const order = await deps.orders.get(ctx, orderId);
  if (!order || !(await deps.orders.canEdit(ctx, orderId))) throw new NotFoundError("order");
  assertCanChange(order, input);
  const designId = await designOfChange(deps, ctx, input);
  const { fabricItemId, liningItemId } = input.changes;
  await assertStockItemUsable(deps, ctx, { id: fabricItemId, currentId: order.fabricItemId, kind: "fabric" });
  await assertStockItemUsable(deps, ctx, { id: liningItemId, currentId: order.liningItemId, kind: "lining" });
  const token = newApprovalToken();
  const created = await deps.orderApprovals.createChangeRequest({
    orderId,
    actorId: ctx.userId,
    tokenHash: await hashApprovalToken(token),
    now: deps.clock.now(),
    reason: input.reason,
    changes: input.changes,
    designId,
  });
  if (!created) throw new AppError("CHANGE_REQUEST_NOT_NEEDED");
  return { url: `${deps.appUrl}/a/${token}`, expiresAt: created.expiresAt.toISOString(), status: "sent" };
}

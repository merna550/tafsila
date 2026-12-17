/** Use cases of the client approval (FR-WS-20): the workshop makes a link; the client reads it, approves or leaves a note without an account. */
import {
  isValidApprovalToken,
  type ApprovalNoteInput,
  type ApprovalStatusResponse,
  type OrderApprovalLink,
  type PublicApproval,
} from "@tafsila/schemas";
import { hashApprovalToken, newApprovalToken } from "../domain/approval-token";
import { NotFoundError } from "../domain/errors";
import { ownOrderPhotoPaths } from "../domain/order-photos";
import type { Clock } from "../ports/clock";
import type { OrderApprovalRepository } from "../ports/order-approval-repository";
import type { OrderRepository } from "../ports/order-repository";
import type { PhotoStorage } from "../ports/photo-storage";
import type { AuthContext } from "../ports/token-verifier";
import { PHOTO_READ_URL_SECONDS } from "./list-photos";

/** Ports the approval use cases need. */
export interface OrderApprovalDeps {
  readonly orders: OrderRepository;
  readonly orderApprovals: OrderApprovalRepository;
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
 */
export async function createOrderApproval(
  deps: OrderApprovalDeps,
  ctx: AuthContext,
  orderId: string,
): Promise<OrderApprovalLink> {
  if (!deps.requestLinkPublicEnabled) throw new NotFoundError("approval");
  // Making a link freezes the order's spec and may move its stage, so it needs the same permission as editing the order.
  if (!(await deps.orders.canEdit(ctx, orderId))) throw new NotFoundError("order");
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

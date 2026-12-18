/** Owner side of the in-memory incoming request repository (FR-WS-19): list, read, decline and accept behave like the database function. */
import { FIRST_ORDER_NUMBER } from "@tafsila/schemas";
import { AppError } from "../../domain/errors";
import type { Clock } from "../../ports/clock";
import type {
  AcceptDecision,
  AcceptedRequest,
  IncomingRequestRepository,
  OwnerRequest,
} from "../../ports/incoming-request-repository";
import { newestFirst, type IncomingRequestRow, type MemoryStore } from "./memory-store";
import { eventRow, newOrderRow, recordDeposit } from "./order-rows";

/**
 * Maps a stored row to the owner's request.
 *
 * @param row - Stored row.
 * @returns The request with its photo paths.
 */
function toOwnerRequest(row: IncomingRequestRow): OwnerRequest {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    piece: row.piece,
    note: row.note,
    neededBy: row.neededBy,
    measurements: row.measurements,
    status: row.status,
    createdAt: row.createdAt,
    photoPaths: row.photoPaths,
  };
}

/**
 * Finds or creates the client of a request by phone, like the database function.
 *
 * @param store - Shared fake database.
 * @param ownerId - Workshop owner.
 * @param row - The request.
 * @param at - Current time as ISO text.
 * @returns The client and whether she was created now.
 */
function clientOf(
  store: MemoryStore,
  ownerId: string,
  row: IncomingRequestRow,
  at: string,
): { id: string; created: boolean } {
  const known = store.clients.find((c) => c.ownerId === ownerId && c.phone === row.phone);
  if (known) return { id: known.id, created: false };
  const id = crypto.randomUUID();
  store.clients.push({
    id,
    ownerId,
    name: row.name,
    notes: null,
    phone: row.phone,
    area: null,
    tags: [],
    createdAt: at,
  });
  return { id, created: true };
}

/**
 * Accepts a request: the client by phone, the order with its deposit and history, and the new status.
 *
 * @param store - Shared fake database.
 * @param owned - The workshop owner and the open request.
 * @param decision - Price, deposit, due date and notes.
 * @param at - Current time as ISO text.
 * @returns The new order and client.
 */
function acceptRow(
  store: MemoryStore,
  owned: { readonly ownerId: string; readonly row: IncomingRequestRow },
  decision: AcceptDecision,
  at: string,
): AcceptedRequest {
  const { ownerId, row } = owned;
  const client = clientOf(store, ownerId, row, at);
  const number = (store.orderCounters.get(ownerId) ?? FIRST_ORDER_NUMBER - 1) + 1;
  store.orderCounters.set(ownerId, number);
  const order = newOrderRow(
    { id: crypto.randomUUID(), ownerId, number, createdAt: at },
    {
      clientId: client.id,
      title: row.piece,
      pricePiastres: decision.pricePiastres,
      paidPiastres: decision.depositPiastres,
      dueDate: decision.dueDate ?? row.neededBy ?? undefined,
      notes: decision.notes ?? undefined,
    },
  );
  store.orders.push(order);
  const eventId = crypto.randomUUID();
  store.orderEvents.push(
    eventRow(order, { id: eventId, actorId: ownerId, at }, { from: null, to: order.stage }),
  );
  if (decision.depositPiastres > 0) {
    recordDeposit(store, order, { paymentId: crypto.randomUUID(), eventId: crypto.randomUUID(), at });
  }
  row.status = "accepted";
  return { orderId: order.id, clientId: client.id, clientCreated: client.created };
}

/**
 * Creates the owner-side methods of the in-memory repository.
 *
 * @param store - Shared fake database.
 * @param clock - Time source (expiry).
 * @returns The list, read, decline and accept methods.
 */
export function createMemoryOwnerRequestMethods(
  store: MemoryStore,
  clock: Clock,
): Pick<IncomingRequestRepository, "listForOwner" | "getForOwner" | "decline" | "accept"> {
  /**
   * Whether a request can still be accepted: new and not expired.
   *
   * @param row - Stored row.
   * @returns True when it is open.
   */
  const open = (row: IncomingRequestRow) => row.status === "new" && new Date(row.expiresAt) > clock.now();
  /**
   * The requests of one owner.
   *
   * @param userId - The caller.
   * @returns Their rows.
   */
  const own = (userId: string) => store.incomingRequests.filter((r) => r.ownerId === userId);
  return {
    listForOwner(ctx, query) {
      const mine = newestFirst(own(ctx.userId));
      const shown = query.status === "new" ? mine.filter(open) : mine;
      return Promise.resolve({
        items: shown.slice(query.offset, query.offset + query.limit).map(toOwnerRequest),
        total: shown.length,
        newCount: mine.filter(open).length,
      });
    },
    getForOwner(ctx, id) {
      const row = own(ctx.userId).find((r) => r.id === id);
      return Promise.resolve(row && toOwnerRequest(row));
    },
    decline(ctx, id) {
      const row = own(ctx.userId).find((r) => r.id === id);
      if (!row || row.status !== "new") return Promise.resolve(false);
      row.status = "declined";
      return Promise.resolve(true);
    },
    accept(ctx, id, decision) {
      const row = own(ctx.userId).find((r) => r.id === id);
      if (!row) return Promise.resolve(undefined);
      if (!open(row)) return Promise.reject(new AppError("REQUEST_ALREADY_HANDLED"));
      return Promise.resolve(
        acceptRow(store, { ownerId: ctx.userId, row }, decision, clock.now().toISOString()),
      );
    },
  };
}

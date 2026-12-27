/** In-memory order approval repository for tests and `pnpm api:test`; supersede, expiry (the passed clock), idempotent approve and the stage move behave like the database functions. */
import { APPROVAL_LIFETIME_DAYS, type StoredApprovalSnapshot } from "@tafsila/schemas";
import type {
  ApprovalRead,
  ChangeRequestWrite,
  OrderApprovalRepository,
} from "../../ports/order-approval-repository";
import type { MemoryStore, OrderApprovalRow, OrderEventRow, OrderRow } from "./memory-store";

/** Milliseconds in one day. */
const DAY_MS = 86_400_000;
/** Length of `YYYY-MM-DD`. */
const DATE_LENGTH = 10;

/**
 * Finds the live link behind a hash: not superseded and not expired at `now`.
 *
 * @param store - Shared fake database.
 * @param tokenHash - SHA-256 hex of the token.
 * @param now - The clock value.
 * @returns The row, or undefined.
 */
function liveRow(store: MemoryStore, tokenHash: string, now: Date): OrderApprovalRow | undefined {
  return store.orderApprovals.find(
    (r) => r.tokenHash === tokenHash && r.status !== "superseded" && new Date(r.expiresAt) > now,
  );
}

/**
 * Appends an approval history row the way the database functions do.
 *
 * @param store - Shared fake database.
 * @param row - The approval it belongs to.
 * @param event - Event kind, time and the user (null for the client).
 * @param event.kind - Event kind.
 * @param event.at - Time of the event.
 * @param event.actorId - The user, or null for the client.
 */
function logEvent(
  store: MemoryStore,
  row: OrderApprovalRow,
  event: { kind: OrderEventRow["kind"]; at: Date; actorId: string | null },
): void {
  const { kind, at, actorId } = event;
  store.orderEvents.push({
    id: crypto.randomUUID(),
    orderId: row.orderId,
    ownerId: row.ownerId,
    kind,
    fromStage: null,
    toStage: null,
    actorId,
    data: { approvalId: row.id },
    at: at.toISOString(),
  });
}

/**
 * Moves the order from `waiting_deposit` to `measuring` and writes the stage event (nothing in any other stage).
 *
 * @param store - Shared fake database.
 * @param row - The approved link.
 * @param at - Time of the move.
 */
function moveToMeasuring(store: MemoryStore, row: OrderApprovalRow, at: Date): void {
  const index = store.orders.findIndex((o) => o.id === row.orderId);
  const order = store.orders[index];
  if (!order || order.stage !== "waiting_deposit") return;
  store.orders[index] = { ...order, stage: "measuring", updatedAt: at.toISOString() };
  store.orderEvents.push({
    id: crypto.randomUUID(),
    orderId: row.orderId,
    ownerId: row.ownerId,
    kind: "stage",
    fromStage: "waiting_deposit",
    toStage: "measuring",
    actorId: null,
    data: {},
    at: at.toISOString(),
  });
}

/**
 * Freezes the spec of an order the way `private.create_order_approval` does.
 *
 * @param store - Shared fake database.
 * @param order - The order.
 * @returns The stored snapshot.
 */
function snapshotOf(store: MemoryStore, order: OrderRow): StoredApprovalSnapshot {
  const set = store.sets.find((s) => s.id === order.measurementSetId && s.ownerId === order.ownerId);
  return {
    title: order.title,
    garmentType: order.garmentType,
    fabricNote: order.fabricNote,
    liningNote: order.liningNote,
    measurementsOn: set ? set.createdAt.slice(0, DATE_LENGTH) : null,
    pricePiastres: order.pricePiastres,
    depositPiastres: order.paidPiastres,
    dueDate: order.dueDate,
    photoPath: store.orderPhotoPaths.get(order.id)?.[0] ?? null,
  };
}

/**
 * Makes a live link for an order and supersedes the older one, like `private.create_order_approval`.
 *
 * @param store - Shared fake database.
 * @param order - The order.
 * @param made - Who makes it, with the hash and the time.
 * @param made.actorId - The user.
 * @param made.tokenHash - SHA-256 hex of the token.
 * @param made.now - The clock value.
 * @returns The new link.
 */
function makeLink(
  store: MemoryStore,
  order: OrderRow,
  made: { actorId: string; tokenHash: string; now: Date },
): OrderApprovalRow {
  for (const old of store.orderApprovals) {
    if (old.orderId === order.id && old.status !== "superseded") old.status = "superseded";
  }
  const at = made.now.toISOString();
  const row: OrderApprovalRow = {
    id: crypto.randomUUID(),
    orderId: order.id,
    ownerId: order.ownerId,
    tokenHash: made.tokenHash,
    snapshot: snapshotOf(store, order),
    status: "sent",
    note: null,
    expiresAt: new Date(made.now.getTime() + APPROVAL_LIFETIME_DAYS * DAY_MS).toISOString(),
    createdAt: at,
    openedAt: null,
    notedAt: null,
    approvedAt: null,
  };
  store.orderApprovals.push(row);
  logEvent(store, row, { kind: "approval_sent", at: made.now, actorId: made.actorId });
  return row;
}

/**
 * The differences a change request logs (the event keeps only these and the reason).
 *
 * @param order - The order before the change.
 * @param write - The request.
 * @returns The event data without the approval id.
 */
function differencesOf(order: OrderRow, write: ChangeRequestWrite): Record<string, unknown> {
  const { pricePiastres, dueDate, fabricNote, liningNote, patternVersionId } = write.changes;
  return {
    reason: write.reason,
    ...(pricePiastres === undefined ? {} : { price: { from: order.pricePiastres, to: pricePiastres } }),
    ...(dueDate === undefined ? {} : { dueDate: { from: order.dueDate, to: dueDate } }),
    ...(fabricNote === undefined ? {} : { fabric: true }),
    ...(liningNote === undefined ? {} : { lining: true }),
    ...(patternVersionId === undefined ? {} : { version: true }),
  };
}

/**
 * The stock link after a change request: a new text replaces the link too, so an absent id clears the old one (like the
 * database function); without a new text the link stays.
 *
 * @param note - The new text, when the request changes it.
 * @param itemId - The item the new text was picked from.
 * @param current - The link the order holds now.
 * @returns The link to store.
 */
function linkAfter(
  note: string | undefined,
  itemId: string | undefined,
  current: string | null,
): string | null {
  return note === undefined ? current : (itemId ?? null);
}

/**
 * Applies a change request's fields to the stored order.
 *
 * @param store - Shared fake database.
 * @param order - The order (replaced in the store).
 * @param write - The request.
 */
function applyChanges(store: MemoryStore, order: OrderRow, write: ChangeRequestWrite): void {
  const { changes } = write;
  const next: OrderRow = {
    ...order,
    pricePiastres: changes.pricePiastres ?? order.pricePiastres,
    dueDate: changes.dueDate ?? order.dueDate,
    fabricNote: changes.fabricNote ?? order.fabricNote,
    fabricItemId: linkAfter(changes.fabricNote, changes.fabricItemId, order.fabricItemId),
    liningNote: changes.liningNote ?? order.liningNote,
    liningItemId: linkAfter(changes.liningNote, changes.liningItemId, order.liningItemId),
    patternVersionId: changes.patternVersionId ?? order.patternVersionId,
    designId: changes.patternVersionId ? write.designId : order.designId,
    updatedAt: write.now.toISOString(),
  };
  store.orders = store.orders.map((existing) => (existing === order ? next : existing));
}

/**
 * Applies a change request like `private.create_order_change_request`: needs an approved link, changes the order, logs one
 * event and makes the new link.
 *
 * @param store - Shared fake database.
 * @param write - The request.
 * @returns The expiry of the new link, or undefined without an approved link.
 */
function changeRequest(store: MemoryStore, write: ChangeRequestWrite): { expiresAt: Date } | undefined {
  const order = store.orders.find((o) => o.id === write.orderId);
  const approved = store.orderApprovals.find((r) => r.orderId === write.orderId && r.status === "approved");
  if (!order || !approved) return undefined;
  const data = differencesOf(order, write);
  applyChanges(store, order, write);
  store.orderEvents.push({
    id: crypto.randomUUID(),
    orderId: order.id,
    ownerId: order.ownerId,
    kind: "change_request",
    fromStage: null,
    toStage: null,
    actorId: write.actorId,
    data: { ...data, approvalId: approved.id },
    at: write.now.toISOString(),
  });
  const changed = store.orders.find((o) => o.id === write.orderId) ?? order;
  return { expiresAt: new Date(makeLink(store, changed, write).expiresAt) };
}

/**
 * Reads the live link of an order for its owner.
 *
 * @param store - Shared fake database.
 * @param ownerId - The caller.
 * @param orderId - Order id.
 * @returns The state, or undefined.
 */
function readLive(store: MemoryStore, ownerId: string, orderId: string): ApprovalRead | undefined {
  const row = store.orderApprovals.find(
    (r) => r.orderId === orderId && r.ownerId === ownerId && r.status !== "superseded",
  );
  if (!row) return undefined;
  return {
    status: row.status as ApprovalRead["status"],
    createdAt: new Date(row.createdAt),
    expiresAt: new Date(row.expiresAt),
    openedAt: row.openedAt ? new Date(row.openedAt) : null,
    notedAt: row.notedAt ? new Date(row.notedAt) : null,
    approvedAt: row.approvedAt ? new Date(row.approvedAt) : null,
    note: row.note,
    snapshot: row.snapshot,
  };
}

/**
 * Creates the in-memory order approval repository.
 *
 * @param store - Shared fake database.
 * @returns An OrderApprovalRepository.
 */
export function createMemoryOrderApprovalRepository(store: MemoryStore): OrderApprovalRepository {
  return {
    create(orderId, actorId, tokenHash, now) {
      const order = store.orders.find((o) => o.id === orderId);
      if (!order) return Promise.resolve(undefined);
      const row = makeLink(store, order, { actorId, tokenHash, now });
      return Promise.resolve({ expiresAt: new Date(row.expiresAt) });
    },
    read: (ctx, orderId) => Promise.resolve(readLive(store, ctx.userId, orderId)),
    createChangeRequest: (write) => Promise.resolve(changeRequest(store, write)),
    open(tokenHash, now) {
      const row = liveRow(store, tokenHash, now);
      if (!row) return Promise.resolve(undefined);
      if (row.status === "sent") {
        row.status = "opened";
        row.openedAt = now.toISOString();
        logEvent(store, row, { kind: "approval_opened", at: now, actorId: null });
      }
      const workshopName =
        store.workshopProfiles.get(row.ownerId)?.displayName ?? store.profiles.get(row.ownerId)?.name ?? "";
      return Promise.resolve({
        orderId: row.orderId,
        ownerId: row.ownerId,
        status: row.status as "sent" | "opened" | "noted" | "approved",
        snapshot: row.snapshot,
        workshopName,
      });
    },
    approve(tokenHash, now) {
      const row = liveRow(store, tokenHash, now);
      if (!row) return Promise.resolve(undefined);
      if (row.status !== "approved") {
        row.status = "approved";
        row.approvedAt = now.toISOString();
        logEvent(store, row, { kind: "approval_approved", at: now, actorId: null });
        moveToMeasuring(store, row, now);
      }
      return Promise.resolve("approved");
    },
    addNote(tokenHash, text, now) {
      const row = liveRow(store, tokenHash, now);
      if (!row) return Promise.resolve(undefined);
      if (row.status === "approved") return Promise.resolve("approved");
      row.status = "noted";
      row.notedAt = now.toISOString();
      row.note = text;
      logEvent(store, row, { kind: "approval_note", at: now, actorId: null });
      return Promise.resolve("noted");
    },
  };
}

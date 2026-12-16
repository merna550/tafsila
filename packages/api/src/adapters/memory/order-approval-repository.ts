/** In-memory order approval repository for tests and `pnpm api:test`; supersede, expiry (the passed clock), idempotent approve and the stage move behave like the database functions. */
import { APPROVAL_LIFETIME_DAYS, type StoredApprovalSnapshot } from "@tafsila/schemas";
import type { OrderApprovalRepository } from "../../ports/order-approval-repository";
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
      for (const old of store.orderApprovals) {
        if (old.orderId === orderId && old.status !== "superseded") old.status = "superseded";
      }
      const row: OrderApprovalRow = {
        id: crypto.randomUUID(),
        orderId,
        ownerId: order.ownerId,
        tokenHash,
        snapshot: snapshotOf(store, order),
        status: "sent",
        note: null,
        expiresAt: new Date(now.getTime() + APPROVAL_LIFETIME_DAYS * DAY_MS).toISOString(),
      };
      store.orderApprovals.push(row);
      logEvent(store, row, { kind: "approval_sent", at: now, actorId });
      return Promise.resolve({ expiresAt: new Date(row.expiresAt) });
    },
    open(tokenHash, now) {
      const row = liveRow(store, tokenHash, now);
      if (!row) return Promise.resolve(undefined);
      if (row.status === "sent") {
        row.status = "opened";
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
      row.note = text;
      logEvent(store, row, { kind: "approval_note", at: now, actorId: null });
      return Promise.resolve("noted");
    },
  };
}

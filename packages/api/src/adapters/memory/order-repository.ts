/** In-memory order repository for tests and `pnpm api:test`; numbers, history and filters behave like the database. */
import { FIRST_ORDER_NUMBER, type OrderEvent, type OrderStage } from "@tafsila/schemas";
import type { OrderRepository } from "../../ports/order-repository";
import {
  newestFirst,
  type MemoryOptions,
  type MemoryStore,
  type OrderEventRow,
  type OrderRow,
} from "./memory-store";
import {
  byAppointment,
  recordDeposit,
  eventRow,
  logOrderChanges,
  removeOrderRows,
  messageEventRow,
  matchesQuery,
  newOrderRow,
  toOrder,
} from "./order-rows";

/**
 * Drops the order and owner ids of a history row.
 *
 * @param row - Stored event.
 * @returns The public event.
 */
function toEvent(row: OrderEventRow): OrderEvent {
  const { id, kind, fromStage, toStage, actorId, data, at } = row;
  return { id, kind, fromStage, toStage, actorId, data, at };
}

/**
 * Creates the `recordMessage` method: appends a `message` event for the caller's own order.
 *
 * @param store - Shared fake database.
 * @param options - Time and id sources.
 * @returns The repository method.
 */
function createRecordMessage(store: MemoryStore, options: MemoryOptions): OrderRepository["recordMessage"] {
  const now = options.now ?? (() => new Date());
  const newId = options.newId ?? (() => crypto.randomUUID());
  return (ctx, orderId, kind) => {
    const row = store.orders.find((r) => r.id === orderId && r.ownerId === ctx.userId);
    if (!row) return Promise.reject(new Error("order not readable"));
    const event = messageEventRow(row, { id: newId(), actorId: ctx.userId, at: now().toISOString() }, kind);
    store.orderEvents.push(event);
    return Promise.resolve(toEvent(event));
  };
}

/**
 * Creates the photo path methods: the paths of the caller's own orders only.
 *
 * @param store - Shared fake database.
 * @returns The two methods.
 */
function createPhotoPathMethods(
  store: MemoryStore,
): Pick<OrderRepository, "getPhotoPaths" | "setPhotoPaths" | "canEdit"> {
  /**
   * Whether the user owns the order.
   *
   * @param userId - The caller.
   * @param id - Order id.
   * @returns True when the row exists and is theirs.
   */
  const owns = (userId: string, id: string) => store.orders.some((r) => r.id === id && r.ownerId === userId);
  return {
    canEdit: (ctx, id) => Promise.resolve(owns(ctx.userId, id)),
    getPhotoPaths: (ctx, id) =>
      Promise.resolve(owns(ctx.userId, id) ? [...(store.orderPhotoPaths.get(id) ?? [])] : undefined),
    setPhotoPaths(ctx, id, paths) {
      if (!owns(ctx.userId, id)) return Promise.resolve(false);
      store.orderPhotoPaths.set(id, [...paths]);
      return Promise.resolve(true);
    },
  };
}

/**
 * Rows owned by the user (what RLS would show).
 *
 * @param store - Shared fake database.
 * @param userId - The caller.
 * @returns Their rows.
 */
function ownRows(store: MemoryStore, userId: string): OrderRow[] {
  return store.orders.filter((row) => row.ownerId === userId);
}

/**
 * Creates the in-memory order repository.
 *
 * @param store - Shared fake database.
 * @param options - Time and id sources.
 * @returns An OrderRepository.
 */
export function createMemoryOrderRepository(
  store: MemoryStore,
  options: MemoryOptions = {},
): OrderRepository {
  const now = options.now ?? (() => new Date());
  const newId = options.newId ?? (() => crypto.randomUUID());
  /**
   * Appends a history row.
   *
   * @param row - The order it belongs to.
   * @param actorId - The caller.
   * @param stages - From and to stage (from is null for `created`).
   */
  const log = (row: OrderRow, actorId: string, stages: { from: OrderStage | null; to: OrderStage }) => {
    store.orderEvents.push(eventRow(row, { id: newId(), actorId, at: now().toISOString() }, stages));
  };
  return {
    create(ctx, input) {
      const number = (store.orderCounters.get(ctx.userId) ?? FIRST_ORDER_NUMBER - 1) + 1;
      store.orderCounters.set(ctx.userId, number);
      const row = newOrderRow(
        { id: newId(), ownerId: ctx.userId, number, createdAt: now().toISOString() },
        input,
      );
      store.orders.push(row);
      log(row, ctx.userId, { from: null, to: row.stage });
      if (input.paidPiastres > 0) {
        recordDeposit(store, row, { paymentId: newId(), eventId: newId(), at: now().toISOString() });
      }
      return Promise.resolve(toOrder(store, row));
    },
    list(ctx, query) {
      const { appointmentOn, limit, offset } = query;
      const matching = ownRows(store, ctx.userId).filter((row) => matchesQuery(store, row, query));
      const ordered = appointmentOn ? byAppointment(matching) : newestFirst(matching);
      const items = ordered.slice(offset, offset + limit).map((row) => toOrder(store, row));
      return Promise.resolve({ items, total: matching.length, limit, offset });
    },
    get(ctx, id) {
      const row = ownRows(store, ctx.userId).find((r) => r.id === id);
      return Promise.resolve(row ? toOrder(store, row) : undefined);
    },
    update(ctx, id, patch) {
      const row = ownRows(store, ctx.userId).find((r) => r.id === id);
      if (!row) return Promise.resolve(undefined);
      const next: OrderRow = { ...row, ...patch, updatedAt: now().toISOString() };
      store.orders = store.orders.map((existing) => (existing === row ? next : existing));
      const meta = { newId, actorId: ctx.userId, at: next.updatedAt };
      logOrderChanges(store, { before: row, after: next }, meta);
      return Promise.resolve(toOrder(store, next));
    },
    remove(ctx, id) {
      const row = ownRows(store, ctx.userId).find((r) => r.id === id);
      if (!row) return Promise.resolve(false);
      removeOrderRows(store, row);
      return Promise.resolve(true);
    },
    listEvents: (ctx, orderId) =>
      Promise.resolve(
        store.orderEvents.filter((e) => e.orderId === orderId && e.ownerId === ctx.userId).map(toEvent),
      ),
    recordMessage: createRecordMessage(store, options),
    ...createPhotoPathMethods(store),
  };
}

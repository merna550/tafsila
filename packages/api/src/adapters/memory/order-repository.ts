/** In-memory order repository for tests and `pnpm api:test`; filters by owner exactly as RLS does. */
import type { Order } from "@tafsila/schemas";
import type { OrderRepository } from "../../ports/order-repository";
import { newestFirst, type MemoryOptions, type MemoryStore, type OrderRow } from "./memory-store";

/**
 * Joins the client name onto a stored row and drops the owner.
 *
 * @param store - Shared fake database.
 * @param row - Stored row.
 * @returns The public order.
 */
function toOrder(store: MemoryStore, row: OrderRow): Order {
  return {
    id: row.id,
    clientId: row.clientId,
    title: row.title,
    stage: row.stage,
    pricePiastres: row.pricePiastres,
    paidPiastres: row.paidPiastres,
    dueDate: row.dueDate,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    clientName: store.clients.find((c) => c.id === row.clientId)?.name ?? "",
  };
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
   * Rows owned by the user (what RLS would show).
   *
   * @param userId - The caller.
   * @returns Their rows.
   */
  const own = (userId: string) => store.orders.filter((row) => row.ownerId === userId);
  return {
    create(ctx, input) {
      const stamp = now().toISOString();
      const row: OrderRow = {
        id: newId(),
        ownerId: ctx.userId,
        clientId: input.clientId,
        title: input.title,
        stage: "waiting_deposit",
        pricePiastres: input.pricePiastres,
        paidPiastres: input.paidPiastres,
        dueDate: input.dueDate ?? null,
        notes: input.notes ?? null,
        createdAt: stamp,
        updatedAt: stamp,
      };
      store.orders.push(row);
      return Promise.resolve(toOrder(store, row));
    },
    list(ctx, { stage, clientId, limit, offset }) {
      const matching = own(ctx.userId).filter(
        (row) => (!stage || row.stage === stage) && (!clientId || row.clientId === clientId),
      );
      const items = newestFirst(matching)
        .slice(offset, offset + limit)
        .map((row) => toOrder(store, row));
      return Promise.resolve({ items, total: matching.length, limit, offset });
    },
    get(ctx, id) {
      const row = own(ctx.userId).find((r) => r.id === id);
      return Promise.resolve(row ? toOrder(store, row) : undefined);
    },
    update(ctx, id, patch) {
      const row = own(ctx.userId).find((r) => r.id === id);
      if (!row) return Promise.resolve(undefined);
      const next: OrderRow = { ...row, ...patch, updatedAt: now().toISOString() };
      store.orders = store.orders.map((existing) => (existing === row ? next : existing));
      return Promise.resolve(toOrder(store, next));
    },
    remove(ctx, id) {
      const row = own(ctx.userId).find((r) => r.id === id);
      if (!row) return Promise.resolve(false);
      store.orders = store.orders.filter((existing) => existing !== row);
      return Promise.resolve(true);
    },
  };
}

/** Drizzle order repository: every query runs as the user through withUser, so RLS decides what is visible. */
import type { Order } from "@tafsila/schemas";
import { and, desc, eq, getTableColumns, sql, type SQL } from "drizzle-orm";
import type { OrderRepository } from "../../ports/order-repository";
import { clients, orders } from "./schema";
import type { Tx, WithUser } from "./with-user";

/** Order columns plus the client name from the join. */
const orderColumns = { ...getTableColumns(orders), clientName: clients.name };

/** An order row as selected by {@link orderColumns}. */
type OrderDbRow = typeof orders.$inferSelect & { readonly clientName: string };

/**
 * Maps a row to the API shape.
 *
 * @param row - Database row with the client name.
 * @returns The order with ISO timestamps.
 */
function toOrder(row: OrderDbRow): Order {
  return {
    id: row.id,
    clientId: row.clientId,
    clientName: row.clientName,
    title: row.title,
    stage: row.stage,
    pricePiastres: row.pricePiastres,
    paidPiastres: row.paidPiastres,
    dueDate: row.dueDate,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Reads one order with its client name.
 *
 * @param tx - The user's transaction.
 * @param id - Order id.
 * @returns The order, or undefined.
 */
async function readOne(tx: Tx, id: string): Promise<Order | undefined> {
  const [row] = await tx
    .select(orderColumns)
    .from(orders)
    .innerJoin(clients, and(eq(clients.id, orders.clientId), eq(clients.ownerId, orders.ownerId)))
    .where(eq(orders.id, id));
  return row ? toOrder(row) : undefined;
}

/**
 * Creates the Drizzle order repository.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @returns An OrderRepository.
 */
export function createOrderRepository(withUser: WithUser): OrderRepository {
  return {
    create: (ctx, input) =>
      withUser(ctx, async (tx) => {
        const [row] = await tx
          .insert(orders)
          .values({
            ownerId: ctx.userId,
            clientId: input.clientId,
            title: input.title,
            pricePiastres: input.pricePiastres,
            paidPiastres: input.paidPiastres,
            dueDate: input.dueDate ?? null,
            notes: input.notes ?? null,
          })
          .returning({ id: orders.id });
        if (!row) throw new Error("insert returned no row");
        const order = await readOne(tx, row.id);
        if (!order) throw new Error("inserted order not readable");
        return order;
      }),
    list: (ctx, { stage, clientId, limit, offset }) =>
      withUser(ctx, async (tx) => {
        const filters: SQL[] = [];
        if (stage) filters.push(eq(orders.stage, stage));
        if (clientId) filters.push(eq(orders.clientId, clientId));
        const where = filters.length > 0 ? and(...filters) : undefined;
        const rows = await tx
          .select(orderColumns)
          .from(orders)
          .innerJoin(clients, and(eq(clients.id, orders.clientId), eq(clients.ownerId, orders.ownerId)))
          .where(where)
          .orderBy(desc(orders.createdAt), desc(orders.id))
          .limit(limit)
          .offset(offset);
        const [counted] = await tx
          .select({ total: sql<number>`count(*)::int` })
          .from(orders)
          .where(where);
        return { items: rows.map(toOrder), total: counted?.total ?? 0, limit, offset };
      }),
    get: (ctx, id) => withUser(ctx, (tx) => readOne(tx, id)),
    update: (ctx, id, patch) =>
      withUser(ctx, async (tx) => {
        const updated = await tx
          .update(orders)
          .set({ ...patch, updatedAt: new Date() })
          .where(eq(orders.id, id))
          .returning({ id: orders.id });
        return updated.length === 0 ? undefined : readOne(tx, id);
      }),
    remove: (ctx, id) =>
      withUser(ctx, async (tx) => {
        const deleted = await tx.delete(orders).where(eq(orders.id, id)).returning({ id: orders.id });
        return deleted.length > 0;
      }),
  };
}

/** Drizzle stock repository: every query runs as the user through withUser, so RLS decides what is visible. */
import type { ListStockQuery, StockItem, StockMovement } from "@tafsila/schemas";
import { and, asc, desc, eq, ilike, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import { AppError } from "../../domain/errors";
import type { StockRepository } from "../../ports/stock-repository";
import { escapeLike } from "./escape-like";
import { sqlState } from "./sql-state";
import { stockItems, stockMovements } from "./stock-schema";
import type { Tx, WithUser } from "./with-user";

/** SQLSTATE of a check violation and of a foreign key violation (`restrict`, or the item vanished). */
const CHECK_VIOLATION = "23514";
const FOREIGN_KEY_VIOLATION = "23503";

/**
 * Maps a row to the API shape.
 *
 * @param row - Database row.
 * @returns The item with ISO timestamps.
 */
function toItem(row: typeof stockItems.$inferSelect): StockItem {
  return {
    id: row.id,
    kind: row.kind,
    name: row.name,
    colour: row.colour,
    widthCm: row.widthCm,
    unit: row.unit,
    quantity: row.quantity,
    costPiastres: row.costPiastres,
    location: row.location,
    lowAt: row.lowAt,
    archivedAt: row.archivedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Maps a row to the API shape.
 *
 * @param row - Database row.
 * @returns The movement with an ISO time.
 */
function toMovement(row: typeof stockMovements.$inferSelect): StockMovement {
  return {
    id: row.id,
    itemId: row.itemId,
    kind: row.kind,
    quantity: row.quantity,
    orderId: row.orderId,
    costPiastres: row.costPiastres,
    note: row.note,
    at: row.at.toISOString(),
    by: row.by,
  };
}

/**
 * Reads the message of one thrown value.
 *
 * @param value - Thrown value or its cause.
 * @returns The message, or an empty text.
 */
function textOf(value: unknown): string {
  const message = (value as { message?: unknown } | undefined)?.message;
  return typeof message === "string" ? message : "";
}

/**
 * Reads the message of a thrown value and of its cause.
 *
 * @param error - Thrown value.
 * @returns Both messages joined.
 */
function messageOf(error: unknown): string {
  return textOf(error) + textOf((error as { cause?: unknown }).cause);
}

/**
 * Turns the refusals of the movement trigger and the item foreign key into domain errors.
 *
 * @param error - What the driver threw.
 * @returns The domain error, or the original error when it is not one of those.
 */
function mapDatabaseError(error: unknown): unknown {
  const state = sqlState(error);
  const text = messageOf(error);
  if (state === CHECK_VIOLATION && text.includes("STOCK_NOT_ENOUGH")) return new AppError("STOCK_NOT_ENOUGH");
  if (state === CHECK_VIOLATION && text.includes("STOCK_ITEM_ARCHIVED"))
    return new AppError("STOCK_ITEM_ARCHIVED");
  if (state === FOREIGN_KEY_VIOLATION && text.includes("stock_movements_item_id_owner_id_fkey")) {
    return new AppError("STOCK_ITEM_HAS_MOVEMENTS");
  }
  return error;
}

/**
 * Runs a write and maps the database refusals.
 *
 * @param run - The write.
 * @returns Its result.
 */
async function mapped<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw mapDatabaseError(error);
  }
}

/**
 * Reads the items that match a list query, by kind then name.
 *
 * @param tx - Transaction of the caller.
 * @param query - Filters.
 * @returns The items.
 */
async function listItems(tx: Tx, query: ListStockQuery): Promise<StockItem[]> {
  const filters: SQL[] = [query.archived ? isNotNull(stockItems.archivedAt) : isNull(stockItems.archivedAt)];
  if (query.kind) filters.push(eq(stockItems.kind, query.kind));
  if (query.q) {
    const pattern = `%${escapeLike(query.q)}%`;
    const match = or(
      ilike(stockItems.name, pattern),
      ilike(stockItems.colour, pattern),
      ilike(stockItems.location, pattern),
    );
    if (match) filters.push(match);
  }
  const rows = await tx
    .select()
    .from(stockItems)
    .where(and(...filters))
    .orderBy(asc(stockItems.kind), asc(stockItems.name), asc(stockItems.id));
  return rows.map(toItem);
}

/**
 * The item queries: list, read, create, update and remove.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @returns The item half of a StockRepository.
 */
function itemQueries(
  withUser: WithUser,
): Pick<StockRepository, "list" | "get" | "create" | "update" | "remove"> {
  return {
    list: (ctx, query) => withUser(ctx, (tx) => listItems(tx, query)),
    get: (ctx, id) =>
      withUser(ctx, async (tx) => {
        const [row] = await tx.select().from(stockItems).where(eq(stockItems.id, id));
        return row ? toItem(row) : undefined;
      }),
    create: (ctx, input) =>
      withUser(ctx, async (tx) => {
        const [row] = await tx
          .insert(stockItems)
          .values({ ...input, ownerId: ctx.userId })
          .returning();
        if (!row) throw new Error("insert returned no row");
        return toItem(row);
      }),
    update: (ctx, id, patch) =>
      withUser(ctx, async (tx) => {
        const { archived, ...fields } = patch;
        const archivedAt = archived === undefined ? {} : { archivedAt: archived ? new Date() : null };
        const [row] = await tx
          .update(stockItems)
          .set({ ...fields, ...archivedAt, updatedAt: new Date() })
          .where(eq(stockItems.id, id))
          .returning();
        return row ? toItem(row) : undefined;
      }),
    remove: (ctx, id) =>
      mapped(() =>
        withUser(ctx, async (tx) => {
          const deleted = await tx
            .delete(stockItems)
            .where(eq(stockItems.id, id))
            .returning({ id: stockItems.id });
          return deleted.length > 0;
        }),
      ),
  };
}

/**
 * The movement queries: add (the trigger moves the quantity), list, and the money permission check.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @returns The movement half of a StockRepository.
 */
function movementQueries(
  withUser: WithUser,
): Pick<StockRepository, "addMovement" | "listMovements" | "listUses" | "canSeeMoney"> {
  return {
    addMovement: (ctx, itemId, input) =>
      mapped(() =>
        withUser(ctx, async (tx) => {
          const [current] = await tx
            .select({ id: stockItems.id })
            .from(stockItems)
            .where(eq(stockItems.id, itemId));
          if (!current) return undefined;
          const [row] = await tx
            .insert(stockMovements)
            .values({ ...input, itemId, ownerId: ctx.userId })
            .returning();
          const [item] = await tx.select().from(stockItems).where(eq(stockItems.id, itemId));
          if (!row || !item) throw new Error("movement or item missing after insert");
          return { movement: toMovement(row), item: toItem(item) };
        }),
      ),
    listMovements: (ctx, itemId) =>
      withUser(ctx, async (tx) => {
        const rows = await tx
          .select()
          .from(stockMovements)
          .where(eq(stockMovements.itemId, itemId))
          .orderBy(desc(stockMovements.at), desc(stockMovements.id));
        return rows.map(toMovement);
      }),
    listUses: (ctx, orderId) =>
      withUser(ctx, async (tx) => {
        const rows = await tx
          .select({ movement: stockMovements, item: stockItems })
          .from(stockMovements)
          .innerJoin(stockItems, eq(stockItems.id, stockMovements.itemId))
          .where(and(eq(stockMovements.orderId, orderId), eq(stockMovements.kind, "use")))
          .orderBy(desc(stockMovements.at), desc(stockMovements.id));
        return rows.map(({ movement, item }) => ({
          ...toMovement(movement),
          itemName: item.name,
          itemColour: item.colour,
          itemUnit: item.unit,
        }));
      }),
    canSeeMoney: (ctx) =>
      withUser(ctx, async (tx) => {
        const rows = await tx.execute<{ allowed: boolean }>(
          sql`select private.workshop_can(${ctx.userId}::uuid, 'money') as allowed`,
        );
        return rows[0]?.allowed === true;
      }),
  };
}

/**
 * Creates the Drizzle stock repository.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @returns A StockRepository.
 */
export function createStockRepository(withUser: WithUser): StockRepository {
  return { ...itemQueries(withUser), ...movementQueries(withUser) };
}

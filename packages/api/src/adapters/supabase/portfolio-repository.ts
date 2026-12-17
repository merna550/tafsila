/** Drizzle portfolio repository: own-portfolio queries run as the user (RLS); the public read calls a private function as the API role. */
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { AppError } from "../../domain/errors";
import type { PortfolioRepository, PortfolioRow } from "../../ports/portfolio-repository";
import { orders } from "./schema";
import { portfolioItems } from "./portfolio-schema";
import { safeDbError, sqlState } from "./safe-db-error";
import type { Tx, WithApiRole, WithUser } from "./with-user";

/** SQLSTATE the limit trigger raises (configuration_limit_exceeded) and of a unique violation. */
const LIMIT_EXCEEDED = "53400";
const UNIQUE_VIOLATION = "23505";
/** Most delivered orders the pick list returns. */
const CANDIDATE_LIMIT = 50;

/** Columns of `private.public_portfolio`. */
interface PublicRow {
  id: string;
  photo_path: string;
  caption: string;
}

/**
 * Maps a row to the port shape.
 *
 * @param row - Database row.
 * @returns The item.
 */
function toRow(row: typeof portfolioItems.$inferSelect): PortfolioRow {
  return {
    id: row.id,
    orderId: row.orderId,
    photoPath: row.photoPath,
    caption: row.caption,
    position: row.position,
  };
}

/**
 * Runs an insert and turns the limit and duplicate refusals into domain errors; any other error is rewritten without bound values.
 *
 * @param run - The insert.
 * @returns Its result.
 */
async function mappedInsert<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    const state = sqlState(error);
    if (state === LIMIT_EXCEEDED) throw new AppError("PORTFOLIO_LIMIT");
    if (state === UNIQUE_VIOLATION) throw new AppError("PORTFOLIO_DUPLICATE");
    throw safeDbError("portfolio insert failed", error);
  }
}

/**
 * Inserts an item at the end of the caller's portfolio.
 *
 * @param tx - User transaction.
 * @param ownerId - The caller.
 * @param item - Order id, photo path and caption.
 * @returns The stored item.
 */
async function insertItem(
  tx: Tx,
  ownerId: string,
  item: Parameters<PortfolioRepository["add"]>[1],
): Promise<PortfolioRow> {
  const [last] = await tx
    .select({ position: sql<number>`coalesce(max(${portfolioItems.position}), -1)::int` })
    .from(portfolioItems)
    .where(eq(portfolioItems.ownerId, ownerId));
  const [row] = await tx
    .insert(portfolioItems)
    .values({ ownerId, ...item, position: (last?.position ?? -1) + 1, confirmed: true })
    .returning();
  if (!row) throw new Error("portfolio insert left no row");
  return toRow(row);
}

/**
 * Rewrites the positions of the caller's items when `ids` is exactly her items.
 *
 * @param tx - User transaction.
 * @param ownerId - The caller.
 * @param ids - New order.
 * @returns False when `ids` is not exactly her items.
 */
async function rewritePositions(tx: Tx, ownerId: string, ids: readonly string[]): Promise<boolean> {
  const rows = await tx
    .select({ id: portfolioItems.id })
    .from(portfolioItems)
    .where(eq(portfolioItems.ownerId, ownerId));
  if (rows.length !== ids.length || !rows.every((row) => ids.includes(row.id))) return false;
  for (const [position, id] of ids.entries()) {
    await tx
      .update(portfolioItems)
      .set({ position })
      .where(and(eq(portfolioItems.id, id), eq(portfolioItems.ownerId, ownerId)));
  }
  return true;
}

/**
 * Reads the caller's delivered orders that have photos, newest first.
 *
 * @param tx - User transaction.
 * @param ownerId - The caller.
 * @returns At most 50 orders (title and photo paths).
 */
async function deliveredWithPhotos(tx: Tx, ownerId: string) {
  return await tx
    .select({ orderId: orders.id, title: orders.title, photoPaths: orders.photoPaths })
    .from(orders)
    .where(
      and(
        eq(orders.ownerId, ownerId),
        eq(orders.stage, "delivered"),
        sql`cardinality(${orders.photoPaths}) > 0`,
      ),
    )
    .orderBy(desc(orders.updatedAt))
    .limit(CANDIDATE_LIMIT);
}

/**
 * Creates the Drizzle portfolio repository.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @param withApiRole - Door to the private public-read function.
 * @returns A PortfolioRepository.
 */
export function createPortfolioRepository(withUser: WithUser, withApiRole: WithApiRole): PortfolioRepository {
  return {
    list: (ctx) =>
      withUser(ctx, async (tx) =>
        (
          await tx
            .select()
            .from(portfolioItems)
            .where(eq(portfolioItems.ownerId, ctx.userId))
            .orderBy(asc(portfolioItems.position), asc(portfolioItems.createdAt))
        ).map(toRow),
      ),
    add: (ctx, item) => mappedInsert(() => withUser(ctx, (tx) => insertItem(tx, ctx.userId, item))),
    remove: (ctx, id) =>
      withUser(ctx, async (tx) => {
        const [row] = await tx
          .delete(portfolioItems)
          .where(and(eq(portfolioItems.id, id), eq(portfolioItems.ownerId, ctx.userId)))
          .returning();
        return row && toRow(row);
      }),
    removeByPath: (ctx, photoPath) =>
      withUser(ctx, async (tx) => {
        await tx
          .delete(portfolioItems)
          .where(and(eq(portfolioItems.photoPath, photoPath), eq(portfolioItems.ownerId, ctx.userId)));
      }),
    reorder: (ctx, ids) => withUser(ctx, (tx) => rewritePositions(tx, ctx.userId, ids)),
    candidates: (ctx) => withUser(ctx, (tx) => deliveredWithPhotos(tx, ctx.userId)),
    publicBySlug: (slug) =>
      withApiRole(async (tx) => {
        const rows = (await tx.execute(
          sql`select * from private.public_portfolio(${slug})`,
        )) as unknown as PublicRow[];
        return rows.map((row) => ({ id: row.id, photoPath: row.photo_path, caption: row.caption }));
      }),
  };
}

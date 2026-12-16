/** Drizzle quote repository: every query runs as the user through withUser, so RLS (permission `money`) decides what is visible. */
import type { PriceTemplate } from "@tafsila/schemas";
import { and, asc, desc, eq, gte, ne, sql } from "drizzle-orm";
import type { QuoteRepository, StoredQuote } from "../../ports/quote-repository";
import { orderQuotes, priceTemplates } from "./order-quotes-schema";
import { clients, orders } from "./schema";
import type { WithUser } from "./with-user";

/** Most similar orders returned. */
const SIMILAR_LIMIT = 50;

/**
 * Maps a row to the stored quote.
 *
 * @param row - Database row.
 * @returns The quote with an ISO time.
 */
function toQuote(row: typeof orderQuotes.$inferSelect): StoredQuote {
  return {
    orderId: row.orderId,
    lines: row.lines,
    overheadPercent: row.overheadPercent,
    costPiastres: row.costPiastres,
    marginPercent: row.marginPercent,
    suggestedPiastres: row.suggestedPiastres,
    finalPiastres: row.finalPiastres,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Maps a row to the API shape.
 *
 * @param row - Database row.
 * @returns The template with an ISO time.
 */
function toTemplate(row: typeof priceTemplates.$inferSelect): PriceTemplate {
  return {
    id: row.id,
    name: row.name,
    garmentType: row.garmentType,
    lines: row.lines,
    marginPercent: row.marginPercent,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * The quote operations: read and save (last save wins).
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @returns The quote half of a QuoteRepository.
 */
function quoteQueries(withUser: WithUser): Pick<QuoteRepository, "get" | "save"> {
  return {
    get: (ctx, orderId) =>
      withUser(ctx, async (tx) => {
        const [row] = await tx.select().from(orderQuotes).where(eq(orderQuotes.orderId, orderId));
        return row ? toQuote(row) : undefined;
      }),
    save: (ctx, orderId, quote) =>
      withUser(ctx, async (tx) => {
        const [row] = await tx
          .insert(orderQuotes)
          .values({ ...quote, orderId, ownerId: ctx.userId })
          .onConflictDoUpdate({ target: orderQuotes.orderId, set: { ...quote, updatedAt: new Date() } })
          .returning();
        if (!row) throw new Error("quote missing after save");
        return toQuote(row);
      }),
  };
}

/**
 * The template operations: list, create and remove.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @returns The template half of a QuoteRepository.
 */
function templateQueries(
  withUser: WithUser,
): Pick<QuoteRepository, "listTemplates" | "createTemplate" | "removeTemplate"> {
  return {
    listTemplates: (ctx) =>
      withUser(ctx, async (tx) => {
        const rows = await tx
          .select()
          .from(priceTemplates)
          .orderBy(asc(priceTemplates.createdAt), asc(priceTemplates.id));
        return rows.map(toTemplate);
      }),
    createTemplate: (ctx, input) =>
      withUser(ctx, async (tx) => {
        const [row] = await tx
          .insert(priceTemplates)
          .values({
            ownerId: ctx.userId,
            name: input.name,
            garmentType: input.garmentType ?? null,
            lines: input.lines,
            marginPercent: input.marginPercent,
          })
          .returning();
        if (!row) throw new Error("template missing after insert");
        return toTemplate(row);
      }),
    removeTemplate: (ctx, id) =>
      withUser(ctx, async (tx) => {
        const deleted = await tx
          .delete(priceTemplates)
          .where(eq(priceTemplates.id, id))
          .returning({ id: priceTemplates.id });
        return deleted.length > 0;
      }),
  };
}

/**
 * The order lists pricing reads: similar orders and delivered orders with a quote.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @returns The list half of a QuoteRepository.
 */
function listQueries(withUser: WithUser): Pick<QuoteRepository, "listSimilar" | "listDelivered"> {
  return {
    listSimilar: (ctx, { garmentType, excludeOrderId, since }) =>
      withUser(ctx, async (tx) => {
        const rows = await tx
          .select({
            orderId: orders.id,
            number: orders.number,
            title: orders.title,
            pricePiastres: orders.pricePiastres,
            createdAt: orders.createdAt,
            costPiastres: orderQuotes.costPiastres,
          })
          .from(orders)
          .leftJoin(orderQuotes, eq(orderQuotes.orderId, orders.id))
          .where(
            and(
              eq(orders.garmentType, garmentType),
              ne(orders.id, excludeOrderId),
              gte(orders.createdAt, since),
            ),
          )
          .orderBy(desc(orders.createdAt), desc(orders.id))
          .limit(SIMILAR_LIMIT);
        return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
      }),
    listDelivered: (ctx) =>
      withUser(ctx, (tx) =>
        tx
          .select({
            orderId: orders.id,
            number: orders.number,
            title: orders.title,
            clientName: clients.name,
            pricePiastres: orders.pricePiastres,
            costPiastres: orderQuotes.costPiastres,
          })
          .from(orders)
          .innerJoin(orderQuotes, eq(orderQuotes.orderId, orders.id))
          .innerJoin(clients, and(eq(clients.id, orders.clientId), eq(clients.ownerId, orders.ownerId)))
          .where(eq(orders.stage, "delivered"))
          .orderBy(desc(orders.number)),
      ),
  };
}

/**
 * Creates the Drizzle quote repository.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @returns A QuoteRepository.
 */
export function createQuoteRepository(withUser: WithUser): QuoteRepository {
  return {
    ...quoteQueries(withUser),
    ...templateQueries(withUser),
    ...listQueries(withUser),
    canSeeMoney: (ctx) =>
      withUser(ctx, async (tx) => {
        const rows = await tx.execute<{ allowed: boolean }>(
          sql`select private.workshop_can(${ctx.userId}::uuid, 'money') as allowed`,
        );
        return rows[0]?.allowed === true;
      }),
  };
}

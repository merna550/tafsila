/** In-memory quote repository for tests and `pnpm api:test`: one quote per order, templates and the order lists pricing reads. */
import type { PriceTemplate } from "@tafsila/schemas";
import type { QuoteRepository, StoredQuote } from "../../ports/quote-repository";
import type { MemoryOptions, MemoryStore, OrderQuoteRow, PriceTemplateRow } from "./memory-store";

/** Most similar orders returned, like the database query. */
const SIMILAR_LIMIT = 50;

/** Parts every group of operations shares. */
interface Parts {
  readonly store: MemoryStore;
  readonly now: () => Date;
  readonly newId: () => string;
}

/**
 * Drops the owner of a stored quote.
 *
 * @param row - Stored quote.
 * @returns The public quote.
 */
function toQuote(row: OrderQuoteRow): StoredQuote {
  return {
    orderId: row.orderId,
    lines: row.lines,
    overheadPercent: row.overheadPercent,
    costPiastres: row.costPiastres,
    marginPercent: row.marginPercent,
    suggestedPiastres: row.suggestedPiastres,
    finalPiastres: row.finalPiastres,
    updatedAt: row.updatedAt,
  };
}

/**
 * Drops the owner of a stored template.
 *
 * @param row - Stored template.
 * @returns The public template.
 */
function toTemplate(row: PriceTemplateRow): PriceTemplate {
  return {
    id: row.id,
    name: row.name,
    garmentType: row.garmentType,
    lines: row.lines,
    marginPercent: row.marginPercent,
    createdAt: row.createdAt,
  };
}

/**
 * Whether a row is the caller's template with this id.
 *
 * @param row - Stored template.
 * @param id - Template id.
 * @param userId - The caller.
 * @returns True when it is.
 */
function isMine(row: PriceTemplateRow, id: string, userId: string): boolean {
  return row.id === id && row.ownerId === userId;
}

/**
 * The cost of the saved quote of an order.
 *
 * @param store - Shared fake database.
 * @param orderId - Order id.
 * @returns Piastres, or null without a quote.
 */
function costOfOrder(store: MemoryStore, orderId: string): number | null {
  return store.orderQuotes.find((quote) => quote.orderId === orderId)?.costPiastres ?? null;
}

/**
 * The quote operations: read and save (last save wins).
 *
 * @param parts - Store, clock and id source.
 * @returns The quote half of a QuoteRepository.
 */
function quoteOperations({ store, now }: Parts): Pick<QuoteRepository, "get" | "save"> {
  return {
    get: (ctx, orderId) => {
      const row = store.orderQuotes.find(
        (quote) => quote.orderId === orderId && quote.ownerId === ctx.userId,
      );
      return Promise.resolve(row ? toQuote(row) : undefined);
    },
    save: (ctx, orderId, quote) => {
      const row: OrderQuoteRow = { ...quote, orderId, ownerId: ctx.userId, updatedAt: now().toISOString() };
      store.orderQuotes = [...store.orderQuotes.filter((existing) => existing.orderId !== orderId), row];
      return Promise.resolve(toQuote(row));
    },
  };
}

/**
 * The template operations: list, create and remove.
 *
 * @param parts - Store, clock and id source.
 * @returns The template half of a QuoteRepository.
 */
function templateOperations({
  store,
  now,
  newId,
}: Parts): Pick<QuoteRepository, "listTemplates" | "createTemplate" | "removeTemplate"> {
  return {
    listTemplates: (ctx) =>
      Promise.resolve(store.priceTemplates.filter((row) => row.ownerId === ctx.userId).map(toTemplate)),
    createTemplate: (ctx, input) => {
      const row: PriceTemplateRow = {
        id: newId(),
        ownerId: ctx.userId,
        name: input.name,
        garmentType: input.garmentType ?? null,
        lines: input.lines,
        marginPercent: input.marginPercent,
        createdAt: now().toISOString(),
      };
      store.priceTemplates.push(row);
      return Promise.resolve(toTemplate(row));
    },
    removeTemplate: (ctx, id) => {
      const found = store.priceTemplates.some((row) => isMine(row, id, ctx.userId));
      store.priceTemplates = store.priceTemplates.filter((row) => !isMine(row, id, ctx.userId));
      return Promise.resolve(found);
    },
  };
}

/**
 * The order lists pricing reads: similar orders and delivered orders with a quote.
 *
 * @param parts - Store, clock and id source.
 * @returns The list half of a QuoteRepository.
 */
function listOperations({ store }: Parts): Pick<QuoteRepository, "listSimilar" | "listDelivered"> {
  return {
    listSimilar: (ctx, { garmentType, excludeOrderId, since }) =>
      Promise.resolve(
        store.orders
          .filter(
            (row) =>
              row.ownerId === ctx.userId &&
              row.garmentType === garmentType &&
              row.id !== excludeOrderId &&
              new Date(row.createdAt) >= since,
          )
          .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, SIMILAR_LIMIT)
          .map((row) => ({
            orderId: row.id,
            number: row.number,
            title: row.title,
            pricePiastres: row.pricePiastres,
            createdAt: row.createdAt,
            costPiastres: costOfOrder(store, row.id),
          })),
      ),
    listDelivered: (ctx) =>
      Promise.resolve(
        store.orders
          .filter((row) => row.ownerId === ctx.userId && row.stage === "delivered")
          .flatMap((row) => {
            const costPiastres = costOfOrder(store, row.id);
            const clientName = store.clients.find((client) => client.id === row.clientId)?.name ?? "";
            const { id: orderId, number, title, pricePiastres } = row;
            return costPiastres === null
              ? []
              : [{ orderId, number, title, clientName, pricePiastres, costPiastres }];
          }),
      ),
  };
}

/**
 * Creates the in-memory quote repository.
 *
 * @param store - Shared fake database (its `orders` decide who owns an order).
 * @param options - Time and id sources.
 * @returns A QuoteRepository.
 */
export function createMemoryQuoteRepository(
  store: MemoryStore,
  options: MemoryOptions = {},
): QuoteRepository {
  const parts: Parts = {
    store,
    now: options.now ?? (() => new Date()),
    newId: options.newId ?? (() => crypto.randomUUID()),
  };
  return {
    ...quoteOperations(parts),
    ...templateOperations(parts),
    ...listOperations(parts),
    canSeeMoney: () => Promise.resolve(true),
  };
}

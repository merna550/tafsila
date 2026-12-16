/** Drizzle client repository: every query runs as the user through withUser, so RLS decides what is visible. */
import {
  MEASUREMENTS_STALE_DAYS,
  type Client,
  type ImportClientRow,
  type ListClientsQuery,
  type OrderStage,
  type Page,
} from "@tafsila/schemas";
import { toAsciiDigits } from "@tafsila/utils";
import { and, desc, eq, getTableColumns, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { AppError } from "../../domain/errors";
import type { ClientRepository } from "../../ports/client-repository";
import { escapeLike } from "./escape-like";
import { sqlState } from "./sql-state";
import { clients, measurementSets, orders } from "./schema";
import type { Tx, WithUser } from "./with-user";

/** Columns of `clients` plus the aggregate columns of {@link summaryColumns}. */
type ClientDbRow = typeof clients.$inferSelect & {
  readonly setCount: number;
  readonly latestSizeLabel: string | null;
  readonly lastSetAt: Date | string | null;
  readonly ordersCount: number;
  readonly lastOrder: { id: string; title: string; stage: OrderStage } | null;
  readonly balance: number;
  readonly overdue: boolean;
};

/** Fewest digits a search must have before it also matches phones (shorter text searches names only). */
const MIN_PHONE_SEARCH_DIGITS = 4;

/** Sets of the client in the current row, newest first (RLS limits them to the caller's). */
const ofClient = sql`${measurementSets.clientId} = ${clients.id}`;

/** Orders of the client in the current row (RLS limits them to the caller's). */
const ofClientOrders = sql`${orders.clientId} = ${clients.id}`;

/** Newest set date as SQL, shared by the summary and the `old_measurements` filter. */
const newestSetAt = sql`(select max(${measurementSets.createdAt}) from ${measurementSets} where ${ofClient})`;

/** Sum of price minus paid over all the client's orders, in piastres (0 when she has none). */
const balanceSql = sql`coalesce((select sum(${orders.pricePiastres} - ${orders.paidPiastres}) from ${orders} where ${ofClientOrders}), 0)::int`;

/** Today in Cairo, the workshop's day (the due date is a plain date). */
const cairoToday = sql`(now() at time zone 'Africa/Cairo')::date`;

/** True when one of the client's orders is late: remaining above 0 and (delivered or the due date passed), ADR-410 point 5. */
const overdueSql = sql`exists (select 1 from ${orders} where ${ofClientOrders} and ${orders.pricePiastres} - ${orders.paidPiastres} > 0 and (${orders.stage} = 'delivered' or ${orders.dueDate} < ${cairoToday}))`;

/**
 * Aggregate columns read together with each client row: one query per page, never one per client.
 * The count comes from the sets table, the label and date from the newest set (indexed on `client_id`).
 */
const summaryColumns = {
  setCount: sql<number>`(select count(*)::int from ${measurementSets} where ${ofClient})`,
  latestSizeLabel: sql<
    string | null
  >`(select ${measurementSets.sizeLabel} from ${measurementSets} where ${ofClient} order by ${measurementSets.createdAt} desc, ${measurementSets.id} desc limit 1)`,
  lastSetAt: sql<Date | string | null>`${newestSetAt}`,
  ordersCount: sql<number>`(select count(*)::int from ${orders} where ${ofClientOrders})`,
  lastOrder: sql<{
    id: string;
    title: string;
    stage: OrderStage;
  } | null>`(select json_build_object('id', ${orders.id}, 'title', ${orders.title}, 'stage', ${orders.stage}) from ${orders} where ${ofClientOrders} order by ${orders.createdAt} desc, ${orders.id} desc limit 1)`,
  balance: sql<number>`${balanceSql}`,
  overdue: sql<boolean>`${overdueSql}`,
};

/** The summary of a client created a moment ago: no sets, no orders. */
const NO_SUMMARY = {
  setCount: 0,
  latestSizeLabel: null,
  lastSetAt: null,
  ordersCount: 0,
  lastOrder: null,
  balance: 0,
  overdue: false,
};

/** What every client read selects: the table columns and the summary. */
const clientColumns = { ...getTableColumns(clients), ...summaryColumns };

/**
 * Maps a row to the API shape.
 *
 * @param row - Database row.
 * @returns The client with an ISO date.
 */
function toClient(row: ClientDbRow): Client {
  return {
    id: row.id,
    name: row.name,
    notes: row.notes,
    phone: row.phone,
    area: row.area,
    tags: row.tags,
    createdAt: row.createdAt.toISOString(),
    summary: {
      measurementSetCount: row.setCount,
      latestSizeLabel: row.latestSizeLabel,
      lastMeasurementAt: row.lastSetAt === null ? null : new Date(row.lastSetAt).toISOString(),
      ordersCount: row.ordersCount,
      lastOrder: row.lastOrder,
      balancePiastres: row.balance,
      overdue: row.overdue,
    },
  };
}

/**
 * Digits to look for in phones: ASCII digits only, one leading 0 dropped (`0101234` finds `+201012345678`).
 *
 * @param q - The search text.
 * @returns The digits, or null when there are too few to search phones.
 */
function phoneDigits(q: string): string | null {
  const all = toAsciiDigits(q).replace(/\D/g, "");
  return all.length >= MIN_PHONE_SEARCH_DIGITS ? all.replace(/^0/, "") : null;
}

/**
 * The phone part of a search: a LIKE on the digits, only when there are enough of them.
 *
 * @param q - The search text.
 * @returns A condition, or undefined when the text is too short to be a phone search.
 */
function phoneMatch(q: string): SQL | undefined {
  const digits = phoneDigits(q);
  if (!digits) return undefined;
  const pattern = `%${escapeLike(digits)}%`;
  return sql`${clients.phone} like ${pattern}`;
}

/**
 * The WHERE condition of a summary filter.
 *
 * @param filter - The requested filter, if any.
 * @returns A condition, or undefined for no filter.
 */
function summaryFilter(filter: ListClientsQuery["filter"]): SQL | undefined {
  if (filter === "open") {
    return sql`exists (select 1 from ${orders} where ${ofClientOrders} and ${orders.stage} <> 'delivered')`;
  }
  if (filter === "owes") return sql`${balanceSql} > 0`;
  if (filter !== "old_measurements") return undefined;
  const cutoff = sql`now() - make_interval(days => ${MEASUREMENTS_STALE_DAYS})`;
  return sql`(${newestSetAt} is null or ${newestSetAt} < ${cutoff})`;
}

/**
 * The WHERE condition of the list: name or phone search and the summary filter.
 *
 * @param query - The list query.
 * @returns A condition, or undefined for "all clients".
 */
function listCondition({ q, filter }: ListClientsQuery): SQL | undefined {
  const search = q ? or(ilike(clients.name, `%${escapeLike(q)}%`), phoneMatch(q)) : undefined;
  return and(search, summaryFilter(filter));
}

/**
 * Runs a write and maps the workshop phone uniqueness refusal to CLIENT_PHONE_TAKEN.
 *
 * @param write - The insert or update.
 * @returns What the write returned.
 */
async function mapPhoneTaken<T>(write: () => Promise<T>): Promise<T> {
  try {
    return await write();
  } catch (error) {
    if (sqlState(error) === "23505") throw new AppError("CLIENT_PHONE_TAKEN");
    throw error;
  }
}

/**
 * Deletes a client row; orders still pointing at it (ON DELETE RESTRICT) become CLIENT_HAS_ORDERS.
 *
 * @param tx - The user's transaction.
 * @param id - Client id.
 * @returns True when a row was deleted.
 */
async function deleteClientRow(tx: Tx, id: string): Promise<boolean> {
  try {
    const deleted = await tx.delete(clients).where(eq(clients.id, id)).returning({ id: clients.id });
    return deleted.length > 0;
  } catch (error) {
    if (sqlState(error) === "23503") throw new AppError("CLIENT_HAS_ORDERS");
    throw error;
  }
}

/**
 * Reads one page of clients with their summaries and the total for the same condition.
 *
 * @param tx - The user's transaction.
 * @param query - Search, filter and paging.
 * @returns The page.
 */
async function listPage(tx: Tx, query: ListClientsQuery): Promise<Page<Client>> {
  const { limit, offset } = query;
  const where = listCondition(query);
  const rows = await tx
    .select(clientColumns)
    .from(clients)
    .where(where)
    .orderBy(desc(clients.createdAt), desc(clients.id))
    .limit(limit)
    .offset(offset);
  const [counted] = await tx
    .select({ total: sql<number>`count(*)::int` })
    .from(clients)
    .where(where);
  return { items: rows.map(toClient), total: counted?.total ?? 0, limit, offset };
}

/**
 * Finds which of the phones the caller already has.
 *
 * @param tx - The user's transaction.
 * @param phones - Normalised phones.
 * @returns The phones that exist.
 */
async function findExistingPhones(tx: Tx, phones: readonly string[]): Promise<ReadonlySet<string>> {
  if (phones.length === 0) return new Set<string>();
  const found = await tx
    .select({ phone: clients.phone })
    .from(clients)
    .where(inArray(clients.phone, [...phones]));
  return new Set(found.flatMap((row) => (row.phone ? [row.phone] : [])));
}

/**
 * Inserts many clients in one statement; a phone the caller already has is skipped (no error).
 *
 * @param tx - The user's transaction.
 * @param ownerId - The caller.
 * @param rows - Rows with a normalised phone.
 * @returns The created client id by phone.
 */
async function insertMany(
  tx: Tx,
  ownerId: string,
  rows: readonly ImportClientRow[],
): Promise<ReadonlyMap<string, string>> {
  if (rows.length === 0) return new Map<string, string>();
  const inserted = await tx
    .insert(clients)
    .values(rows.map((row) => ({ ownerId, name: row.name, phone: row.phone, area: row.area ?? null })))
    .onConflictDoNothing()
    .returning({ id: clients.id, phone: clients.phone });
  return new Map(inserted.flatMap((row) => (row.phone ? [[row.phone, row.id] as const] : [])));
}

/**
 * Creates the Drizzle client repository.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @returns A ClientRepository.
 */
export function createClientRepository(withUser: WithUser): ClientRepository {
  return {
    create: (ctx, input) =>
      withUser(ctx, async (tx) => {
        const [row] = await mapPhoneTaken(() =>
          tx
            .insert(clients)
            .values({
              ownerId: ctx.userId,
              name: input.name,
              notes: input.notes ?? null,
              phone: input.phone ?? null,
              area: input.area ?? null,
              tags: input.tags ?? [],
            })
            .returning(),
        );
        if (!row) throw new Error("insert returned no row");
        return toClient({ ...row, ...NO_SUMMARY });
      }),
    list: (ctx, query) => withUser(ctx, (tx) => listPage(tx, query)),
    count: (ctx) =>
      withUser(ctx, async (tx) => {
        const [counted] = await tx.select({ total: sql<number>`count(*)::int` }).from(clients);
        return counted?.total ?? 0;
      }),
    get: (ctx, id) =>
      withUser(ctx, async (tx) => {
        const [row] = await tx.select(clientColumns).from(clients).where(eq(clients.id, id));
        return row ? toClient(row) : undefined;
      }),
    update: (ctx, id, patch) =>
      withUser(ctx, async (tx) => {
        const changes = {
          ...(patch.name !== undefined ? { name: patch.name } : {}),
          ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
          ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
          ...(patch.area !== undefined ? { area: patch.area } : {}),
          ...(patch.tags !== undefined ? { tags: patch.tags } : {}),
        };
        const updated = await mapPhoneTaken(() =>
          tx.update(clients).set(changes).where(eq(clients.id, id)).returning({ id: clients.id }),
        );
        if (updated.length === 0) return undefined;
        const [row] = await tx.select(clientColumns).from(clients).where(eq(clients.id, id));
        return row ? toClient(row) : undefined;
      }),
    existingPhones: (ctx, phones) => withUser(ctx, (tx) => findExistingPhones(tx, phones)),
    importMany: (ctx, rows) => withUser(ctx, (tx) => insertMany(tx, ctx.userId, rows)),
    remove: (ctx, id) => withUser(ctx, (tx) => deleteClientRow(tx, id)),
  };
}

/** In-memory client repository for tests and `pnpm api:test`; filters by owner exactly as RLS does. */
import {
  MEASUREMENTS_STALE_DAYS,
  type Client,
  type ClientSummary,
  type CreateClientInput,
  type ImportClientRow,
  type ListClientsQuery,
} from "@tafsila/schemas";
import { toAsciiDigits } from "@tafsila/utils";
import { cairoDay } from "../../domain/cairo-day";
import { AppError } from "../../domain/errors";
import { isLatePayment } from "../../domain/payment-reports";
import type { ClientRepository } from "../../ports/client-repository";
import { newestFirst, type ClientRow, type MemoryOptions, type MemoryStore } from "./memory-store";

/** Fewest digits a search must have before it also matches phones. */
const MIN_PHONE_SEARCH_DIGITS = 4;

/** Milliseconds in a day. */
const DAY_MS = 86_400_000;

/**
 * Counts a client's sets and finds the newest one, like the aggregate query of the database adapter.
 *
 * @param store - Shared fake database.
 * @param clientId - The client.
 * @returns The summary shown on the clients list.
 */
function summarize(store: MemoryStore, clientId: string): ClientSummary {
  const sets = newestFirst(store.sets.filter((set) => set.clientId === clientId));
  const newest = sets[0];
  const clientOrders = store.orders.filter((order) => order.clientId === clientId);
  const last = [...clientOrders].sort(
    (a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id),
  )[0];
  return {
    measurementSetCount: sets.length,
    latestSizeLabel: newest?.sizeLabel ?? null,
    lastMeasurementAt: newest?.createdAt ?? null,
    ordersCount: clientOrders.length,
    lastOrder: last ? { id: last.id, title: last.title, stage: last.stage } : null,
    balancePiastres: clientOrders.reduce((sum, order) => sum + order.pricePiastres - order.paidPiastres, 0),
    overdue: clientOrders.some((order) =>
      isLatePayment(
        {
          stage: order.stage,
          dueDate: order.dueDate,
          remainingPiastres: order.pricePiastres - order.paidPiastres,
        },
        cairoDay(new Date()),
      ),
    ),
  };
}

/**
 * Whether a client matches the name or phone search (same rules as the database adapter).
 *
 * @param row - Stored client.
 * @param q - Search text, if any.
 * @returns True when she matches or there is no search.
 */
function matchesSearch(row: ClientRow, q: string | undefined): boolean {
  if (!q) return true;
  if (row.name.toLowerCase().includes(q.toLowerCase())) return true;
  const all = toAsciiDigits(q).replace(/\D/g, "");
  return all.length >= MIN_PHONE_SEARCH_DIGITS && !!row.phone?.includes(all.replace(/^0/, ""));
}

/**
 * Whether a client passes the summary filter.
 *
 * @param store - Shared fake database.
 * @param row - Stored client.
 * @param filter - The requested filter, if any.
 * @param nowMs - Current time in milliseconds.
 * @returns True when she passes or there is no filter.
 */
function matchesFilter(
  store: MemoryStore,
  row: ClientRow,
  filter: ListClientsQuery["filter"],
  nowMs: number,
): boolean {
  if (filter === "open") {
    return store.orders.some((order) => order.clientId === row.id && order.stage !== "delivered");
  }
  const summary = summarize(store, row.id);
  if (filter === "owes") return summary.balancePiastres > 0;
  if (filter === "old_measurements") {
    const newest = summary.lastMeasurementAt;
    return newest === null || Date.parse(newest) < nowMs - MEASUREMENTS_STALE_DAYS * DAY_MS;
  }
  return true;
}

/**
 * Builds the stored row of a new client.
 *
 * @param ownerId - The caller.
 * @param id - New id.
 * @param createdAt - ISO creation time.
 * @param input - Create body (phone already normalised).
 * @returns The row.
 */
function newRow(ownerId: string, id: string, createdAt: string, input: CreateClientInput): ClientRow {
  const { name, notes = null, phone = null, area = null, tags = [] } = input;
  return { id, ownerId, name, notes, phone, area, tags, createdAt };
}

/**
 * Refuses a phone another client of the same owner already has (the unique index of the database).
 *
 * @param rows - The owner's rows.
 * @param phone - Normalised phone, or null.
 * @param exceptId - The client being changed.
 * @throws {AppError} CLIENT_PHONE_TAKEN.
 */
function assertPhoneFree(rows: ClientRow[], phone: string | null | undefined, exceptId?: string): void {
  if (phone && rows.some((row) => row.phone === phone && row.id !== exceptId)) {
    throw new AppError("CLIENT_PHONE_TAKEN");
  }
}

/**
 * Which of the phones belong to a row of the owner.
 *
 * @param rows - The owner's rows.
 * @param phones - Normalised phones.
 * @returns The phones that exist.
 */
function takenPhones(rows: ClientRow[], phones: readonly string[]): ReadonlySet<string> {
  const taken = new Set(rows.flatMap((row) => (row.phone ? [row.phone] : [])));
  return new Set(phones.filter((phone) => taken.has(phone)));
}

/**
 * Adds the rows whose phone the owner does not have yet.
 *
 * @param store - Shared fake database.
 * @param ownerId - The caller.
 * @param rows - Import rows with a normalised phone.
 * @param build - Builds the stored row of an import row.
 * @returns The created client id by phone.
 */
function insertRows(
  store: MemoryStore,
  ownerId: string,
  rows: readonly ImportClientRow[],
  build: (row: ImportClientRow) => ClientRow,
): ReadonlyMap<string, string> {
  const created = new Map<string, string>();
  for (const row of rows) {
    if (store.clients.some((existing) => existing.ownerId === ownerId && existing.phone === row.phone))
      continue;
    const stored = build(row);
    store.clients.push(stored);
    created.set(row.phone, stored.id);
  }
  return created;
}

/**
 * Rows of the owner that match the search and the filter.
 *
 * @param store - Shared fake database.
 * @param rows - The owner's rows.
 * @param query - Search and filter.
 * @param nowMs - Current time in milliseconds.
 * @returns The matching rows.
 */
function matching(
  store: MemoryStore,
  rows: ClientRow[],
  query: ListClientsQuery,
  nowMs: number,
): ClientRow[] {
  return rows.filter((row) => matchesSearch(row, query.q) && matchesFilter(store, row, query.filter, nowMs));
}

/**
 * Removes the owner from a row and adds its summary.
 *
 * @param store - Shared fake database.
 * @param row - Stored row.
 * @returns The public client.
 */
function toClient(store: MemoryStore, row: ClientRow): Client {
  return {
    id: row.id,
    name: row.name,
    notes: row.notes,
    phone: row.phone,
    area: row.area,
    tags: row.tags,
    createdAt: row.createdAt,
    summary: summarize(store, row.id),
  };
}

/**
 * Creates the in-memory client repository.
 *
 * @param store - Shared fake database.
 * @param options - Time and id sources.
 * @returns A ClientRepository.
 */
export function createMemoryClientRepository(
  store: MemoryStore,
  options: MemoryOptions = {},
): ClientRepository {
  const now = options.now ?? (() => new Date());
  const newId = options.newId ?? (() => crypto.randomUUID());
  /**
   * Rows owned by the user (what RLS would show).
   *
   * @param userId - The caller.
   * @returns Their rows.
   */
  const own = (userId: string) => store.clients.filter((row) => row.ownerId === userId);
  /**
   * One owned row by id.
   *
   * @param userId - The caller.
   * @param id - Row id.
   * @returns The row, or undefined.
   */
  const find = (userId: string, id: string) => own(userId).find((row) => row.id === id);
  return {
    create(ctx, input) {
      assertPhoneFree(own(ctx.userId), input.phone);
      const row = newRow(ctx.userId, newId(), now().toISOString(), input);
      store.clients.push(row);
      return Promise.resolve(toClient(store, row));
    },
    list(ctx, query) {
      const { limit, offset } = query;
      const found = matching(store, own(ctx.userId), query, now().getTime());
      const items = newestFirst(found)
        .slice(offset, offset + limit)
        .map((row) => toClient(store, row));
      return Promise.resolve({ items, total: found.length, limit, offset });
    },
    count: (ctx) => Promise.resolve(own(ctx.userId).length),
    get(ctx, id) {
      const row = find(ctx.userId, id);
      return Promise.resolve(row ? toClient(store, row) : undefined);
    },
    update(ctx, id, patch) {
      const row = find(ctx.userId, id);
      if (!row) return Promise.resolve(undefined);
      assertPhoneFree(own(ctx.userId), patch.phone, id);
      const next: ClientRow = {
        ...row,
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
        ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
        ...(patch.area !== undefined ? { area: patch.area } : {}),
        ...(patch.tags !== undefined ? { tags: patch.tags } : {}),
      };
      store.clients = store.clients.map((existing) => (existing === row ? next : existing));
      return Promise.resolve(toClient(store, next));
    },
    existingPhones: (ctx, phones) => Promise.resolve(takenPhones(own(ctx.userId), phones)),
    importMany: (ctx, rows) =>
      Promise.resolve(
        insertRows(store, ctx.userId, rows, (row) => newRow(ctx.userId, newId(), now().toISOString(), row)),
      ),
    remove(ctx, id) {
      const row = find(ctx.userId, id);
      if (!row) return Promise.resolve(false);
      if (store.orders.some((order) => order.clientId === id)) throw new AppError("CLIENT_HAS_ORDERS");
      store.clients = store.clients.filter((existing) => existing !== row);
      store.sets = store.sets.filter((set) => set.clientId !== id);
      return Promise.resolve(true);
    },
  };
}

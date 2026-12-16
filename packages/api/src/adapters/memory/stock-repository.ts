/** In-memory stock repository for tests and `pnpm api:test`; quantities, limits and history behave like the database. */
import type { CreateStockItemInput, StockItem, StockMovement } from "@tafsila/schemas";
import { AppError } from "../../domain/errors";
import type { StockRepository } from "../../ports/stock-repository";
import type { MemoryOptions, MemoryStore, StockItemRow, StockMovementRow } from "./memory-store";

/**
 * Drops the owner of a stored item.
 *
 * @param row - Stored item.
 * @returns The public item.
 */
function toItem(row: StockItemRow): StockItem {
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
    archivedAt: row.archivedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/**
 * Drops the owner of a stored movement.
 *
 * @param row - Stored movement.
 * @returns The public movement.
 */
function toMovement(row: StockMovementRow): StockMovement {
  return {
    id: row.id,
    itemId: row.itemId,
    kind: row.kind,
    quantity: row.quantity,
    orderId: row.orderId,
    costPiastres: row.costPiastres,
    note: row.note,
    at: row.at,
    by: row.by,
  };
}

/**
 * Whether an item matches the search text in its name, colour or location.
 *
 * @param row - Stored item.
 * @param q - Search text.
 * @returns True on a match.
 */
function matches(row: StockItemRow, q: string): boolean {
  const needle = q.toLowerCase();
  return [row.name, row.colour, row.location].some((text) => text?.toLowerCase().includes(needle));
}

/**
 * Builds a stored item with quantity 0.
 *
 * @param id - New id.
 * @param ownerId - Owner.
 * @param at - Creation time (ISO).
 * @param input - Validated item.
 * @returns The row.
 */
function newItemRow(id: string, ownerId: string, at: string, input: CreateStockItemInput): StockItemRow {
  return {
    id,
    ownerId,
    kind: input.kind,
    name: input.name,
    colour: input.colour ?? null,
    widthCm: input.widthCm ?? null,
    unit: input.unit,
    quantity: 0,
    costPiastres: input.costPiastres ?? null,
    location: input.location ?? null,
    lowAt: input.lowAt ?? null,
    archivedAt: null,
    createdAt: at,
    updatedAt: at,
  };
}

/** Clock, id source and item lookup shared by the two halves of the repository. */
interface Parts {
  readonly store: MemoryStore;
  readonly now: () => Date;
  readonly newId: () => string;
  /** The caller's item with this id. */
  readonly mine: (userId: string, id: string) => StockItemRow | undefined;
}

/**
 * The item operations: list, read, create, update and remove.
 *
 * @param parts - Store, clock, ids and lookup.
 * @returns The item half of a StockRepository.
 */
function itemOperations({
  store,
  now,
  newId,
  mine,
}: Parts): Pick<StockRepository, "list" | "get" | "create" | "update" | "remove"> {
  return {
    list(ctx, query) {
      return Promise.resolve(
        store.stockItems
          .filter(
            (row) => row.ownerId === ctx.userId && (row.archivedAt !== null) === (query.archived ?? false),
          )
          .filter(
            (row) =>
              (query.kind ? row.kind === query.kind : true) && (query.q ? matches(row, query.q) : true),
          )
          .sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name))
          .map(toItem),
      );
    },
    get(ctx, id) {
      const row = mine(ctx.userId, id);
      return Promise.resolve(row ? toItem(row) : undefined);
    },
    create(ctx, input) {
      const at = now().toISOString();
      const row = newItemRow(newId(), ctx.userId, at, input);
      store.stockItems.push(row);
      return Promise.resolve(toItem(row));
    },
    update(ctx, id, patch) {
      const row = mine(ctx.userId, id);
      if (!row) return Promise.resolve(undefined);
      const { archived, ...fields } = patch;
      const at = now().toISOString();
      Object.assign(row, fields, { updatedAt: at });
      if (archived !== undefined) row.archivedAt = archived ? at : null;
      return Promise.resolve(toItem(row));
    },
    remove(ctx, id) {
      const row = mine(ctx.userId, id);
      if (!row) return Promise.resolve(false);
      if (store.stockMovements.some((movement) => movement.itemId === id)) {
        return Promise.reject(new AppError("STOCK_ITEM_HAS_MOVEMENTS"));
      }
      store.stockItems = store.stockItems.filter((existing) => existing !== row);
      return Promise.resolve(true);
    },
  };
}

/**
 * The movement operations: add (like the database trigger) and list.
 *
 * @param parts - Store, clock, ids and lookup.
 * @returns The movement half of a StockRepository.
 */
function movementOperations({
  store,
  now,
  newId,
  mine,
}: Parts): Pick<StockRepository, "addMovement" | "listMovements" | "listUses"> {
  return {
    addMovement(ctx, itemId, input) {
      const row = mine(ctx.userId, itemId);
      if (!row) return Promise.resolve(undefined);
      if (row.archivedAt !== null) return Promise.reject(new AppError("STOCK_ITEM_ARCHIVED"));
      if (row.quantity + input.quantity < 0) return Promise.reject(new AppError("STOCK_NOT_ENOUGH"));
      const at = now().toISOString();
      const movement: StockMovementRow = {
        id: newId(),
        ownerId: ctx.userId,
        itemId,
        ...input,
        at,
        by: ctx.userId,
      };
      store.stockMovements.push(movement);
      row.quantity += input.quantity;
      row.updatedAt = at;
      if (input.kind === "purchase" && input.costPiastres !== null) row.costPiastres = input.costPiastres;
      return Promise.resolve({ movement: toMovement(movement), item: toItem(row) });
    },
    listMovements(ctx, itemId) {
      return Promise.resolve(
        store.stockMovements
          .filter((row) => row.itemId === itemId && row.ownerId === ctx.userId)
          .map(toMovement)
          .reverse(),
      );
    },
    listUses(ctx, orderId) {
      const uses = store.stockMovements
        .filter((row) => row.orderId === orderId && row.kind === "use" && row.ownerId === ctx.userId)
        .flatMap((row) => {
          const item = store.stockItems.find((candidate) => candidate.id === row.itemId);
          return item
            ? [{ ...toMovement(row), itemName: item.name, itemColour: item.colour, itemUnit: item.unit }]
            : [];
        });
      return Promise.resolve(uses.toReversed());
    },
  };
}

/**
 * Creates the in-memory stock repository.
 *
 * @param store - Shared fake database.
 * @param options - Time and id sources.
 * @returns A StockRepository.
 */
export function createMemoryStockRepository(
  store: MemoryStore,
  options: MemoryOptions = {},
): StockRepository {
  const parts: Parts = {
    store,
    now: options.now ?? (() => new Date()),
    newId: options.newId ?? (() => crypto.randomUUID()),
    mine: (userId, id) => store.stockItems.find((row) => row.id === id && row.ownerId === userId),
  };
  return { ...itemOperations(parts), ...movementOperations(parts), canSeeMoney: () => Promise.resolve(true) };
}

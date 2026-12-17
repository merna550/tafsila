/** In-memory fit correction repository for tests and `pnpm api:test`; filters by owner exactly as RLS does. */
import { AppError } from "../../domain/errors";
import type { FitCorrectionRepository, StoredFitCorrection } from "../../ports/fit-correction-repository";
import { createMemoryMeasurementSetRepository } from "./measurement-set-repository";
import { createMemoryPatternVersionRepository } from "./pattern-version-repository";
import { newestFirst, type FitCorrectionRow, type MemoryOptions, type MemoryStore } from "./memory-store";

/**
 * The caller's order, as RLS would show it.
 *
 * @param store - Shared fake database.
 * @param userId - The caller.
 * @param id - Order id.
 * @returns The row, or undefined.
 */
function ownOrder(store: MemoryStore, userId: string, id: string) {
  return store.orders.find((r) => r.id === id && r.ownerId === userId);
}

/**
 * The order's corrections in mark order, with the number of the version each produced.
 *
 * @param store - Shared fake database.
 * @param orderId - Order id.
 * @returns The stored corrections.
 */
function listOf(store: MemoryStore, orderId: string): StoredFitCorrection[] {
  return store.fitCorrections
    .filter((row) => row.orderId === orderId)
    .sort((a, b) => a.position - b.position || a.createdAt.localeCompare(b.createdAt))
    .map((row) => ({
      id: row.id,
      position: row.position,
      measurementKey: row.measurementKey,
      deltaMm: row.deltaMm,
      note: row.note,
      appliedVersionNo: store.versions.find((v) => v.id === row.appliedVersionId)?.versionNo ?? null,
      createdAt: row.createdAt,
    }));
}

/**
 * Creates the methods that read and replace the corrections.
 *
 * @param store - Shared fake database.
 * @param options - Time and id sources.
 * @returns The list, replace and history methods.
 */
function createNoteMethods(
  store: MemoryStore,
  options: MemoryOptions,
): Pick<FitCorrectionRepository, "list" | "replacePending" | "recentForClient"> {
  const now = options.now ?? (() => new Date());
  const newId = options.newId ?? (() => crypto.randomUUID());
  return {
    list: (ctx, orderId) =>
      Promise.resolve(ownOrder(store, ctx.userId, orderId) ? listOf(store, orderId) : undefined),
    replacePending(ctx, orderId, items) {
      if (!ownOrder(store, ctx.userId, orderId)) return Promise.resolve(undefined);
      store.fitCorrections = store.fitCorrections.filter(
        (r) => r.orderId !== orderId || r.appliedVersionId !== null,
      );
      const at = now().toISOString();
      const rows: FitCorrectionRow[] = items.map((item, index) => ({
        id: newId(),
        orderId,
        ownerId: ctx.userId,
        position: index + 1,
        measurementKey: item.measurementKey,
        deltaMm: item.deltaMm,
        note: item.note ?? null,
        appliedVersionId: null,
        createdAt: at,
      }));
      store.fitCorrections.push(...rows);
      return Promise.resolve(listOf(store, orderId));
    },
    recentForClient(ctx, clientId, limit) {
      const own = store.orders.filter((o) => o.ownerId === ctx.userId && o.clientId === clientId);
      const withDeltas = newestFirst(own)
        .map((o) => ({
          orderId: o.id,
          deltas: store.fitCorrections
            .filter((r) => r.orderId === o.id)
            .map(({ measurementKey, deltaMm }) => ({ measurementKey, deltaMm })),
        }))
        .filter((entry) => entry.deltas.length > 0);
      return Promise.resolve(withDeltas.slice(0, limit));
    },
  };
}

/**
 * Creates the apply method: the set, the version, the order links and the applied marks, all or nothing.
 *
 * @param store - Shared fake database.
 * @param options - Time and id sources.
 * @param hooks - Test hooks.
 * @returns The apply method.
 */
function createApplyMethod(
  store: MemoryStore,
  options: MemoryOptions,
  hooks: MemoryFitCorrectionHooks,
): FitCorrectionRepository["apply"] {
  const sets = createMemoryMeasurementSetRepository(store, options);
  const versions = createMemoryPatternVersionRepository(store, options);
  // Applies queue up like the order row lock of the database: the second one sees what the first one wrote.
  let queue: Promise<unknown> = Promise.resolve();
  /**
   * Runs one apply (see {@link FitCorrectionRepository.apply}).
   *
   * @param ctx - Verified caller.
   * @param orderId - Order id.
   * @param plan - The validated plan.
   * @returns What was written, or undefined.
   */
  const run: FitCorrectionRepository["apply"] = async (ctx, orderId, plan) => {
    const row = ownOrder(store, ctx.userId, orderId);
    if (!row) return undefined;
    hooks.afterLock?.();
    const pending = store.fitCorrections.filter((r) => r.orderId === orderId && r.appliedVersionId === null);
    const planned = new Set(plan.pendingIds);
    if (pending.length !== planned.size || pending.some((r) => !planned.has(r.id))) {
      throw new AppError("FIT_CORRECTIONS_CHANGED");
    }
    const owner = { ...ctx, userId: row.ownerId };
    const set = await sets.create(owner, plan.set, "fitting");
    const appended = await versions.appendVersion(owner, { ...plan.version, measurementSetId: set.id });
    if (!appended) {
      store.sets = store.sets.filter((existing) => existing.id !== set.id);
      return undefined;
    }
    store.orders = store.orders.map((r) =>
      r === row ? { ...r, measurementSetId: set.id, patternVersionId: appended.version.id } : r,
    );
    store.fitCorrections = store.fitCorrections.map((r) =>
      r.orderId === orderId && r.appliedVersionId === null
        ? { ...r, appliedVersionId: appended.version.id }
        : r,
    );
    return { set, version: appended.version };
  };
  return (ctx, orderId, plan) => {
    // One apply at a time, in call order.
    const next = queue.then(() => run(ctx, orderId, plan));
    queue = next.catch(() => undefined);
    return next;
  };
}

/**
 * Creates the fitting photo path methods.
 *
 * @param store - Shared fake database.
 * @returns The get and set methods.
 */
function createPhotoMethods(
  store: MemoryStore,
): Pick<FitCorrectionRepository, "getPhotoPaths" | "setPhotoPath"> {
  return {
    getPhotoPaths: (ctx, orderId) =>
      Promise.resolve(
        ownOrder(store, ctx.userId, orderId)
          ? { ownerId: ctx.userId, paths: { ...store.fitPhotoPaths.get(orderId) } }
          : undefined,
      ),
    setPhotoPath(ctx, orderId, slot, path) {
      if (!ownOrder(store, ctx.userId, orderId)) return Promise.resolve(false);
      const current = { ...store.fitPhotoPaths.get(orderId) };
      if (path === null) delete current[slot];
      else current[slot] = path;
      store.fitPhotoPaths.set(orderId, current);
      return Promise.resolve(true);
    },
  };
}

/** Hooks that let a test change the data between the service's read and the repository's write. */
export interface MemoryFitCorrectionHooks {
  /** Called when an apply has found the order and is about to check the pending corrections. */
  readonly afterLock?: () => void;
}

/**
 * Creates the in-memory fit correction repository.
 *
 * @param store - Shared fake database.
 * @param options - Time and id sources.
 * @param hooks - Test hooks.
 * @returns A FitCorrectionRepository.
 */
export function createMemoryFitCorrectionRepository(
  store: MemoryStore,
  options: MemoryOptions = {},
  hooks: MemoryFitCorrectionHooks = {},
): FitCorrectionRepository {
  return {
    ...createNoteMethods(store, options),
    apply: createApplyMethod(store, options, hooks),
    ...createPhotoMethods(store),
  };
}

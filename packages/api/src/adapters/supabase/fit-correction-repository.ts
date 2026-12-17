/** Drizzle fit correction repository: every query runs as the user through withUser; an apply is one transaction (ADR-445). */
import { and, asc, desc, eq, isNull } from "drizzle-orm";
import type { OrderDeltas } from "../../domain/fit-corrections";
import type {
  FitApplyOutcome,
  FitApplyPlan,
  FitCorrectionRepository,
  StoredFitCorrection,
} from "../../ports/fit-correction-repository";
import type { AuthContext } from "../../ports/token-verifier";
import type { FitCorrectionInput } from "@tafsila/schemas";
import { fitCorrections } from "./fit-corrections-schema";
import { appendIn } from "./pattern-version-repository";
import { insertSet } from "./measurement-set-repository";
import { safeDbError } from "./safe-db-error";
import { orders, patternVersions } from "./schema";
import type { Tx, WithUser } from "./with-user";

/** Hooks that let a DB test break a step inside the apply transaction to prove the rollback. */
export interface FitCorrectionRepositoryHooks {
  /** Called after the set and the version are written and before the order and the corrections are updated. */
  readonly afterVersion?: () => void;
}

/**
 * Reads the corrections of one order with the number of the version each produced.
 *
 * @param tx - Transaction of the user (RLS applies).
 * @param orderId - Order id.
 * @returns The rows in mark order.
 */
async function listIn(tx: Tx, orderId: string): Promise<StoredFitCorrection[]> {
  const rows = await tx
    .select({ row: fitCorrections, versionNo: patternVersions.versionNo })
    .from(fitCorrections)
    .leftJoin(patternVersions, eq(patternVersions.id, fitCorrections.appliedVersionId))
    .where(eq(fitCorrections.orderId, orderId))
    .orderBy(asc(fitCorrections.position), asc(fitCorrections.createdAt));
  return rows.map(({ row, versionNo }) => ({
    id: row.id,
    position: row.position,
    measurementKey: row.measurementKey,
    deltaMm: row.deltaMm,
    note: row.note,
    appliedVersionNo: versionNo,
    createdAt: row.createdAt.toISOString(),
  }));
}

/**
 * Locks the caller's order row (RLS: an order the caller may not edit is not found).
 *
 * @param tx - Transaction of the user.
 * @param orderId - Order id.
 * @returns The order's owner, or undefined.
 */
async function lockOrder(tx: Tx, orderId: string): Promise<string | undefined> {
  const [order] = await tx
    .select({ ownerId: orders.ownerId })
    .from(orders)
    .where(eq(orders.id, orderId))
    .for("update");
  return order?.ownerId;
}

/**
 * Replaces the pending corrections of an order.
 *
 * @param tx - Transaction of the user.
 * @param orderId - Order id.
 * @param items - The new pending list.
 * @returns The corrections after the change, or undefined when the order is not found.
 */
async function replaceIn(
  tx: Tx,
  orderId: string,
  items: readonly FitCorrectionInput[],
): Promise<StoredFitCorrection[] | undefined> {
  const ownerId = await lockOrder(tx, orderId);
  if (!ownerId) return undefined;
  await tx
    .delete(fitCorrections)
    .where(and(eq(fitCorrections.orderId, orderId), isNull(fitCorrections.appliedVersionId)));
  if (items.length > 0) {
    try {
      await tx.insert(fitCorrections).values(
        items.map((item, index) => ({
          orderId,
          ownerId,
          position: index + 1,
          measurementKey: item.measurementKey,
          deltaMm: item.deltaMm,
          note: item.note ?? null,
        })),
      );
    } catch (error) {
      // The driver message repeats the bound notes; keep only the SQLSTATE.
      throw safeDbError("fit corrections insert failed", error);
    }
  }
  return listIn(tx, orderId);
}

/**
 * Writes the set, the version, the order links and the applied marks in the caller's transaction.
 *
 * @param tx - Transaction of the user.
 * @param ctx - Verified caller.
 * @param target - The order and the validated set and version.
 * @param hooks - Test-only hooks.
 * @returns What was written, or undefined when the order is not found.
 */
async function applyIn(
  tx: Tx,
  ctx: AuthContext,
  target: { readonly orderId: string; readonly plan: FitApplyPlan },
  hooks: FitCorrectionRepositoryHooks,
): Promise<FitApplyOutcome | undefined> {
  const { orderId, plan } = target;
  if (!(await lockOrder(tx, orderId))) return undefined;
  const set = await insertSet(tx, ctx.userId, plan.set, "fitting");
  const appended = await appendIn(tx, ctx, { ...plan.version, measurementSetId: set.id }, {});
  // A design the caller cannot see rolls the whole transaction back, the new set included.
  if (!appended) throw safeDbError("design not visible while applying a fitting", undefined);
  hooks.afterVersion?.();
  await tx
    .update(orders)
    .set({ measurementSetId: set.id, patternVersionId: appended.version.id })
    .where(eq(orders.id, orderId));
  await tx
    .update(fitCorrections)
    .set({ appliedVersionId: appended.version.id })
    .where(and(eq(fitCorrections.orderId, orderId), isNull(fitCorrections.appliedVersionId)));
  return { set, version: appended.version };
}

/**
 * Reads the corrections of a client's orders, newest order first, grouped by order.
 *
 * @param tx - Transaction of the user.
 * @param clientId - Client id.
 * @param limit - How many orders to return.
 * @returns One entry per order.
 */
async function recentIn(tx: Tx, clientId: string, limit: number): Promise<OrderDeltas[]> {
  const rows = await tx
    .select({
      orderId: fitCorrections.orderId,
      key: fitCorrections.measurementKey,
      deltaMm: fitCorrections.deltaMm,
    })
    .from(fitCorrections)
    .innerJoin(orders, eq(orders.id, fitCorrections.orderId))
    .where(eq(orders.clientId, clientId))
    .orderBy(desc(orders.createdAt), desc(orders.id), asc(fitCorrections.position));
  const byOrder = new Map<string, OrderDeltas["deltas"][number][]>();
  for (const { orderId, key, deltaMm } of rows) {
    byOrder.set(orderId, [...(byOrder.get(orderId) ?? []), { measurementKey: key, deltaMm }]);
  }
  return [...byOrder].slice(0, limit).map(([orderId, deltas]) => ({ orderId, deltas }));
}

/**
 * Creates the fitting photo path methods.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @returns The get and set methods.
 */
function createPhotoMethods(
  withUser: WithUser,
): Pick<FitCorrectionRepository, "getPhotoPaths" | "setPhotoPath"> {
  return {
    getPhotoPaths: (ctx, orderId) =>
      withUser(ctx, async (tx) => {
        const [row] = await tx
          .select({ front: orders.fitFrontPath, back: orders.fitBackPath })
          .from(orders)
          .where(eq(orders.id, orderId));
        if (!row) return undefined;
        return { ...(row.front ? { front: row.front } : {}), ...(row.back ? { back: row.back } : {}) };
      }),
    setPhotoPath: (ctx, orderId, slot, path) =>
      withUser(ctx, async (tx) => {
        const patch = slot === "front" ? { fitFrontPath: path } : { fitBackPath: path };
        const updated = await tx
          .update(orders)
          .set(patch)
          .where(eq(orders.id, orderId))
          .returning({ id: orders.id });
        return updated.length > 0;
      }),
  };
}

/**
 * Creates the Drizzle fit correction repository.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @param hooks - Test-only hooks.
 * @returns A FitCorrectionRepository.
 */
export function createFitCorrectionRepository(
  withUser: WithUser,
  hooks: FitCorrectionRepositoryHooks = {},
): FitCorrectionRepository {
  return {
    list: (ctx, orderId) =>
      withUser(ctx, async (tx) => {
        const visible = await tx.select({ id: orders.id }).from(orders).where(eq(orders.id, orderId));
        return visible.length > 0 ? listIn(tx, orderId) : undefined;
      }),
    replacePending: (ctx, orderId, items) => withUser(ctx, (tx) => replaceIn(tx, orderId, items)),
    apply: (ctx, orderId, plan) => withUser(ctx, (tx) => applyIn(tx, ctx, { orderId, plan }, hooks)),
    recentForClient: (ctx, clientId, limit) => withUser(ctx, (tx) => recentIn(tx, clientId, limit)),
    ...createPhotoMethods(withUser),
  };
}

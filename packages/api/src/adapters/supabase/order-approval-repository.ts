/** Order approval repository: calls the private functions as the API role. A failed call is rewritten without the bound values (the token hash, the note). */
import { sql } from "drizzle-orm";
import { storedApprovalSnapshotSchema } from "@tafsila/schemas";
import type {
  ApprovalState,
  OpenedApproval,
  OrderApprovalRepository,
} from "../../ports/order-approval-repository";
import { safeDbError } from "./safe-db-error";
import type { Tx, WithApiRole } from "./with-user";

/** Columns of `private.create_order_approval`. */
interface CreatedRow {
  expires_at: Date | string;
}

/** Columns of `private.open_order_approval`. */
interface OpenedRow {
  order_id: string;
  owner_id: string;
  status: ApprovalState;
  snapshot: unknown;
  workshop_name: string;
}

/** Columns of the approve and note functions. */
interface StatusRow {
  status: ApprovalState;
}

/**
 * Runs one call of the private functions and hides the driver's message on failure (it repeats the bound parameters).
 *
 * @param withApiRole - Door to the private functions.
 * @param what - What was being done, without any value.
 * @param run - The query.
 * @returns What the query returned.
 * @throws {Error} A fixed message with only the SQLSTATE as its cause.
 */
async function guarded<T>(withApiRole: WithApiRole, what: string, run: (tx: Tx) => Promise<T>): Promise<T> {
  try {
    return await withApiRole(run);
  } catch (error) {
    throw safeDbError(`order approval ${what} failed`, error);
  }
}

/**
 * Creates the Drizzle order approval repository.
 *
 * @param withApiRole - Door to the private functions.
 * @returns An OrderApprovalRepository.
 */
export function createOrderApprovalRepository(withApiRole: WithApiRole): OrderApprovalRepository {
  return {
    create: (orderId, actorId, tokenHash, now) =>
      guarded(withApiRole, "create", async (tx) => {
        const rows = (await tx.execute(sql`select * from private.create_order_approval(
          ${orderId}::uuid, ${tokenHash}, ${now.toISOString()}::timestamptz, ${actorId}::uuid)`)) as unknown as CreatedRow[];
        const row = rows[0];
        return row && { expiresAt: new Date(row.expires_at) };
      }),
    open: (tokenHash, now) =>
      guarded(withApiRole, "read", async (tx) => {
        const rows = (await tx.execute(
          sql`select * from private.open_order_approval(${tokenHash}, ${now.toISOString()}::timestamptz)`,
        )) as unknown as OpenedRow[];
        const row = rows[0];
        if (!row) return undefined;
        const snapshot = storedApprovalSnapshotSchema.safeParse(row.snapshot);
        // The snapshot is written by the database function only; a row that does not parse is a bug, reported without its content.
        if (!snapshot.success) throw new Error("stored approval snapshot is invalid");
        return {
          orderId: row.order_id,
          ownerId: row.owner_id,
          status: row.status,
          snapshot: snapshot.data,
          workshopName: row.workshop_name,
        } satisfies OpenedApproval;
      }),
    approve: (tokenHash, now) =>
      guarded(withApiRole, "approve", async (tx) => {
        const rows = (await tx.execute(
          sql`select * from private.approve_order_approval(${tokenHash}, ${now.toISOString()}::timestamptz)`,
        )) as unknown as StatusRow[];
        return rows[0]?.status;
      }),
    addNote: (tokenHash, text, now) =>
      guarded(withApiRole, "note", async (tx) => {
        const rows = (await tx.execute(
          sql`select * from private.add_order_approval_note(${tokenHash}, ${text}, ${now.toISOString()}::timestamptz)`,
        )) as unknown as StatusRow[];
        return rows[0]?.status;
      }),
  };
}

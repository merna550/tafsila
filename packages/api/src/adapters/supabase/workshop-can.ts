/** The one query that asks the database whether the caller holds a workshop permission (`private.workshop_can`). */
import { sql } from "drizzle-orm";
import type { AuthContext } from "../../ports/token-verifier";
import type { WithUser } from "./with-user";

/**
 * Asks whether the caller may act for her own workshop with a permission.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @param ctx - Verified caller.
 * @param permission - A permission name such as `money` or `reports`.
 * @returns True when the permission is held.
 */
export function workshopCan(withUser: WithUser, ctx: AuthContext, permission: string): Promise<boolean> {
  return withUser(ctx, async (tx) => {
    const rows = await tx.execute<{ allowed: boolean }>(
      sql`select private.workshop_can(${ctx.userId}::uuid, ${permission}) as allowed`,
    );
    return rows[0]?.allowed === true;
  });
}

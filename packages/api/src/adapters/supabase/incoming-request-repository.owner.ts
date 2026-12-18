/** Owner side of the Supabase incoming request repository (FR-WS-19): list, read and decline run as the user under RLS; accept calls the private function. */
import { sql } from "drizzle-orm";
import { AppError } from "../../domain/errors";
import type { IncomingRequestRepository, OwnerRequest } from "../../ports/incoming-request-repository";
import { messageOf, safeDbError, sqlState } from "./safe-db-error";
import type { WithApiRole, WithUser } from "./with-user";

/** SQLSTATE of `raise exception` in plpgsql. */
const RAISE_EXCEPTION = "P0001";

/** Columns of `public.incoming_requests` the owner reads. */
interface RequestRow {
  id: string;
  client_name: string;
  client_phone: string;
  piece: string;
  note: string | null;
  needed_by: string | null;
  measurements: Record<string, number> | null;
  status: OwnerRequest["status"];
  created_at: string | Date;
  photo_paths: string[];
}

/** Columns the owner reads, in one place. */
const COLUMNS = sql.raw(
  "id, client_name, client_phone, piece, note, needed_by::text as needed_by, measurements, status, created_at, photo_paths",
);

/**
 * Maps a row to the owner's request.
 *
 * @param row - Database row.
 * @returns The request.
 */
function toRequest(row: RequestRow): OwnerRequest {
  return {
    id: row.id,
    name: row.client_name,
    phone: row.client_phone,
    piece: row.piece,
    note: row.note,
    neededBy: row.needed_by,
    measurements: row.measurements,
    status: row.status,
    createdAt: new Date(row.created_at).toISOString(),
    photoPaths: row.photo_paths,
  };
}

/**
 * Creates the owner-side methods.
 *
 * @param withUser - Door that runs as the signed-in user.
 * @param withApiRole - Door to the private accept function.
 * @returns The list, read, decline and accept methods.
 */
export function createOwnerRequestMethods(
  withUser: WithUser,
  withApiRole: WithApiRole,
): Pick<IncomingRequestRepository, "listForOwner" | "getForOwner" | "decline" | "accept"> {
  return {
    listForOwner: (ctx, query) =>
      withUser(ctx, async (tx) => {
        const filter = query.status === "new" ? sql`where status = 'new' and expires_at > now()` : sql``;
        const rows = (await tx.execute(
          sql`select ${COLUMNS} from public.incoming_requests ${filter}
              order by created_at desc, id desc limit ${query.limit} offset ${query.offset}`,
        )) as unknown as RequestRow[];
        const counts = (await tx.execute(
          sql`select count(*)::int as total from public.incoming_requests ${filter}`,
        )) as unknown as { total: number }[];
        const newCount = (await tx.execute(
          sql`select count(*)::int as n from public.incoming_requests where status = 'new' and expires_at > now()`,
        )) as unknown as { n: number }[];
        return { items: rows.map(toRequest), total: counts[0]?.total ?? 0, newCount: newCount[0]?.n ?? 0 };
      }),
    getForOwner: (ctx, id) =>
      withUser(ctx, async (tx) => {
        const rows = (await tx.execute(
          sql`select ${COLUMNS} from public.incoming_requests where id = ${id}::uuid`,
        )) as unknown as RequestRow[];
        return rows[0] ? toRequest(rows[0]) : undefined;
      }),
    decline: (ctx, id) =>
      withUser(ctx, async (tx) => {
        const rows = (await tx.execute(
          sql`update public.incoming_requests set status = 'declined'
              where id = ${id}::uuid and status = 'new' returning id`,
        )) as unknown as { id: string }[];
        return rows.length > 0;
      }),
    async accept(ctx, id, decision) {
      try {
        return await withApiRole(async (tx) => {
          const rows = (await tx.execute(sql`select * from private.accept_incoming_request(
            ${ctx.userId}::uuid, ${id}::uuid, ${decision.pricePiastres}, ${decision.depositPiastres},
            ${decision.dueDate}::date, ${decision.notes}
          )`)) as unknown as { new_order_id: string; new_client_id: string; client_created: boolean }[];
          const row = rows[0];
          return (
            row && {
              orderId: row.new_order_id,
              clientId: row.new_client_id,
              clientCreated: row.client_created,
            }
          );
        });
      } catch (error) {
        if (sqlState(error) === RAISE_EXCEPTION && messageOf(error).includes("REQUEST_ALREADY_HANDLED")) {
          throw new AppError("REQUEST_ALREADY_HANDLED");
        }
        throw safeDbError("incoming request accept failed", error);
      }
    },
  };
}

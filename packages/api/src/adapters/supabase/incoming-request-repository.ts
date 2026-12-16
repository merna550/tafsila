/** Incoming request repository: calls the private functions as the API role (the public never touches the table). */
import { sql } from "drizzle-orm";
import { AppError } from "../../domain/errors";
import type {
  ExpiredRequest,
  IncomingRequestRepository,
  StoredIncomingRequest,
} from "../../ports/incoming-request-repository";
import type { WithApiRole } from "./with-user";

/** SQLSTATE of `raise exception` in plpgsql. */
const RAISE_EXCEPTION = "P0001";

/** Columns of `private.create_incoming_request`. */
interface CreatedRow {
  id: string;
  owner_id: string;
  photo_paths: string[];
}

/** Columns of `private.expired_incoming_requests`. */
interface ExpiredRow {
  id: string;
  owner_id: string;
}

/**
 * Reads the text of a thrown value and its cause.
 *
 * @param error - Thrown value.
 * @returns The messages joined.
 */
function messageOf(error: unknown): string {
  const own = (error as { message?: unknown }).message;
  const cause = (error as { cause?: { message?: unknown } }).cause?.message;
  return `${typeof own === "string" ? own : ""}${typeof cause === "string" ? cause : ""}`;
}

/**
 * Turns the cap refusal of the database function into the domain error.
 *
 * @param error - Thrown value.
 * @throws {AppError} REQUESTS_LIMIT_REACHED.
 * @throws {Error} Any other failure, rewritten without the driver message: it repeats the bound parameters (name, phone,
 *   note), which must not reach logs or Sentry. Only the SQLSTATE is kept, as the cause.
 */
export function mapRefusal(error: unknown): never {
  const state = (error as { code?: unknown; cause?: { code?: unknown } }).code;
  const code = typeof state === "string" ? state : (error as { cause?: { code?: unknown } }).cause?.code;
  if (code === RAISE_EXCEPTION && messageOf(error).includes("REQUESTS_LIMIT_REACHED")) {
    throw new AppError("REQUESTS_LIMIT_REACHED");
  }
  throw new Error("incoming request insert failed", { cause: { code } });
}

/**
 * Creates the Drizzle incoming request repository.
 *
 * @param withApiRole - Door to the private functions.
 * @returns An IncomingRequestRepository.
 */
export function createIncomingRequestRepository(withApiRole: WithApiRole): IncomingRequestRepository {
  return {
    async create(input) {
      // The extensions are one of jpg, png, webp (checked by the use case); the function checks them again.
      const extensions = `{${input.photoExtensions.join(",")}}`;
      const measurements = input.measurements ? JSON.stringify(input.measurements) : null;
      try {
        return await withApiRole(async (tx) => {
          const rows = (await tx.execute(sql`select * from private.create_incoming_request(
            ${input.slug}, ${input.id}::uuid, ${input.name}, ${input.phone}, ${input.piece}, ${input.note},
            ${input.neededBy}::date, ${measurements}::jsonb, ${extensions}::text[]
          )`)) as unknown as CreatedRow[];
          const row = rows[0];
          return (
            row &&
            ({
              id: row.id,
              ownerId: row.owner_id,
              photoPaths: row.photo_paths,
            } satisfies StoredIncomingRequest)
          );
        });
      } catch (error) {
        return mapRefusal(error);
      }
    },
    listExpired: (now, limit) =>
      withApiRole(async (tx) => {
        const rows = (await tx.execute(
          sql`select * from private.expired_incoming_requests(${now.toISOString()}::timestamptz, ${limit})`,
        )) as unknown as ExpiredRow[];
        return rows.map((row): ExpiredRequest => ({ id: row.id, ownerId: row.owner_id }));
      }),
    deleteMany: (ids) =>
      withApiRole(async (tx) => {
        if (ids.length === 0) return 0;
        const idArray = `{${ids.join(",")}}`;
        const rows = (await tx.execute(
          sql`select private.delete_incoming_requests(${idArray}::uuid[]) as count`,
        )) as unknown as { count: number }[];
        return rows[0]?.count ?? 0;
      }),
  };
}

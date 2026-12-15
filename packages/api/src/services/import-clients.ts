/** Use case: import up to 500 clients (CSV or phone contacts) with a dry run that reports what would happen. */
import type { ImportClientRow, ImportClientsInput, ImportClientsResult } from "@tafsila/schemas";
import { normalizeClientPhone } from "@tafsila/utils";
import { AppError } from "../domain/errors";
import type { PlanLimitValues } from "../domain/plan-limits";
import type { ClientRepository } from "../ports/client-repository";
import type { PlanLimits } from "../ports/plan-limits";
import type { AuthContext } from "../ports/token-verifier";

/** Ports this use case needs. */
export interface ImportClientsDeps {
  readonly clients: ClientRepository;
  readonly planLimits: PlanLimits;
}

/** One request row after its phone was normalised. */
interface Prepared {
  readonly index: number;
  readonly row: ImportClientRow;
  readonly phone: string | null;
}

/** Status of a row before the database is asked (the rest are `new`). */
type RowStatus = ImportClientsResult["rows"][number]["status"];

/**
 * Normalises every phone and marks the invalid ones and the repeats inside the request.
 *
 * @param rows - Request rows.
 * @returns Prepared rows and the status already known for some of them.
 */
function prepare(rows: readonly ImportClientRow[]): { prepared: Prepared[]; known: Map<number, RowStatus> } {
  const seen = new Set<string>();
  const known = new Map<number, RowStatus>();
  const prepared = rows.map((row, index) => {
    const phone = normalizeClientPhone(row.phone);
    if (phone === null) known.set(index, "invalid_phone");
    else if (seen.has(phone)) known.set(index, "duplicate_in_file");
    else seen.add(phone);
    return { index, row, phone };
  });
  return { prepared, known };
}

/**
 * Checks the plan limit for the rows that would be created.
 *
 * @param limits - The caller's limits.
 * @param current - Clients she has now.
 * @param requested - Rows that would be created.
 * @param dryRun - A dry run reports the room left instead of refusing.
 * @returns Room the plan has before this call (null = unlimited).
 * @throws {AppError} CLIENT_LIMIT_REACHED on a real run that goes over the limit.
 */
function checkLimit(
  limits: PlanLimitValues,
  current: number,
  requested: number,
  dryRun: boolean,
): number | null {
  const { maxClients } = limits;
  if (maxClients === null) return null;
  const room = Math.max(0, maxClients - current);
  if (requested > room && !dryRun) {
    throw new AppError("CLIENT_LIMIT_REACHED", {
      details: { clientLimit: { maxClients, current, requested } },
    });
  }
  return room;
}

/**
 * Status of a row nothing known rules out.
 *
 * @param dryRun - Whether nothing is written.
 * @param clientId - The created id, if the insert returned one.
 * @returns `new` on a dry run; else `created`, or `phone_taken` when a parallel request got the number first.
 */
function freshStatus(dryRun: boolean, clientId: string | null): RowStatus {
  if (dryRun) return "new";
  return clientId ? "created" : "phone_taken";
}

/**
 * Imports clients for the caller, or reports what the import would do.
 *
 * @param deps - Client repository and plan limits.
 * @param ctx - Verified caller.
 * @param input - Rows and the dry-run flag.
 * @returns A status per row, the counts and the room the plan has left.
 * @throws {AppError} CLIENT_LIMIT_REACHED when a real run would pass the plan's client limit (nothing is created).
 */
export async function importClients(
  deps: ImportClientsDeps,
  ctx: AuthContext,
  input: ImportClientsInput,
): Promise<ImportClientsResult> {
  const { prepared, known } = prepare(input.clients);
  const candidates = prepared.filter((p) => !known.has(p.index));
  const existing = await deps.clients.existingPhones(
    ctx,
    candidates.map((p) => p.phone as string),
  );
  for (const p of candidates) if (existing.has(p.phone as string)) known.set(p.index, "phone_taken");
  const fresh = candidates.filter((p) => !known.has(p.index));
  const room = checkLimit(
    await deps.planLimits.limits(ctx),
    await deps.clients.count(ctx),
    fresh.length,
    input.dryRun,
  );
  const created = input.dryRun
    ? new Map<string, string>()
    : await deps.clients.importMany(
        ctx,
        fresh.map((p) => ({ ...p.row, phone: p.phone as string })),
      );
  const rows = prepared.map((p) => {
    const clientId = (p.phone && created.get(p.phone)) || null;
    const status = known.get(p.index) ?? freshStatus(input.dryRun, clientId);
    return { index: p.index, status, phone: p.phone, clientId };
  });
  const createdCount = rows.filter((row) => row.status === "created").length;
  const wouldCreate = rows.filter((row) => row.status === "new" || row.status === "created").length;
  const remaining = room === null || input.dryRun ? room : room - createdCount;
  return { rows, createdCount, skippedCount: rows.length - wouldCreate, remaining };
}

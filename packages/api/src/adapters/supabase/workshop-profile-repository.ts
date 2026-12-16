/** Drizzle workshop profile repository: own-profile queries run as the user (RLS), stats and the public read call private functions as the API role. */
import type { WorkshopProfile, WorkshopStats } from "@tafsila/schemas";
import { eq, sql } from "drizzle-orm";
import { AppError } from "../../domain/errors";
import type {
  PublicWorkshopRecord,
  WorkshopProfileRepository,
} from "../../ports/workshop-profile-repository";
import { sqlState } from "./sql-state";
import type { WithApiRole, WithUser } from "./with-user";
import { workshopProfiles } from "./workshop-profiles-schema";

/** SQLSTATE of a unique violation (the slug). */
const UNIQUE_VIOLATION = "23505";
/** SQLSTATE the `guard_workshop_slug` trigger raises for a slug change after the link was on. */
const INSUFFICIENT_PRIVILEGE = "42501";

/** Columns of `private.workshop_stats`. */
interface StatsRow {
  delivered_pieces: number;
  on_time_percent: number | null;
  clients_count: number;
}

/** Columns of `private.public_workshop`. */
interface PublicRow extends StatsRow {
  slug: string;
  display_name: string;
  area: string | null;
  bio: string | null;
  specialties: string[];
  price_min_piastres: number | null;
  price_max_piastres: number | null;
  lead_days_min: number | null;
  lead_days_max: number | null;
  years_experience: number | null;
  accepts_bulk: boolean;
}

/**
 * Maps a row to the API shape.
 *
 * @param row - Database row.
 * @returns The profile.
 */
function toProfile(row: typeof workshopProfiles.$inferSelect): WorkshopProfile {
  return {
    slug: row.slug,
    slugLocked: row.slugLocked,
    displayName: row.displayName,
    phone: row.phone,
    area: row.area,
    address: row.address,
    bio: row.bio,
    specialties: row.specialties,
    priceMinPiastres: row.priceMinPiastres,
    priceMaxPiastres: row.priceMaxPiastres,
    leadDaysMin: row.leadDaysMin,
    leadDaysMax: row.leadDaysMax,
    yearsExperience: row.yearsExperience,
    acceptsBulk: row.acceptsBulk,
    requestLinkEnabled: row.requestLinkEnabled,
    hourlyRatePiastres: row.hourlyRatePiastres,
    overheadPercent: row.overheadPercent,
  };
}

/**
 * Maps the stats columns to the API shape.
 *
 * @param row - Function result.
 * @returns The stats.
 */
function toStats(row: StatsRow): WorkshopStats {
  return {
    deliveredPieces: row.delivered_pieces,
    onTimePercent: row.on_time_percent,
    clientsCount: row.clients_count,
  };
}

/**
 * Maps the public function's columns to the public card (without the portfolio).
 *
 * @param row - Function result.
 * @returns The public record.
 */
function toPublic(row: PublicRow): PublicWorkshopRecord {
  return {
    slug: row.slug,
    displayName: row.display_name,
    area: row.area,
    bio: row.bio,
    specialties: row.specialties,
    priceMinPiastres: row.price_min_piastres,
    priceMaxPiastres: row.price_max_piastres,
    leadDaysMin: row.lead_days_min,
    leadDaysMax: row.lead_days_max,
    yearsExperience: row.years_experience,
    acceptsBulk: row.accepts_bulk,
    stats: toStats(row),
  };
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
 * Runs a write and turns the slug refusals into domain errors.
 *
 * @param run - The write.
 * @returns Its result.
 */
async function mapped<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    const state = sqlState(error);
    if (state === UNIQUE_VIOLATION) throw new AppError("WORKSHOP_SLUG_TAKEN");
    if (state === INSUFFICIENT_PRIVILEGE && messageOf(error).includes("WORKSHOP_SLUG_LOCKED")) {
      throw new AppError("WORKSHOP_SLUG_LOCKED");
    }
    throw error;
  }
}

/**
 * Creates the Drizzle workshop profile repository.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @param withApiRole - Door to the private stats and public functions.
 * @returns A WorkshopProfileRepository.
 */
export function createWorkshopProfileRepository(
  withUser: WithUser,
  withApiRole: WithApiRole,
): WorkshopProfileRepository {
  return {
    get: (ctx) =>
      withUser(ctx, async (tx) => {
        const [row] = await tx
          .select()
          .from(workshopProfiles)
          .where(eq(workshopProfiles.ownerId, ctx.userId));
        return row ? toProfile(row) : undefined;
      }),
    create: (ctx, initial) =>
      mapped(() =>
        withUser(ctx, async (tx) => {
          await tx
            .insert(workshopProfiles)
            .values({ ownerId: ctx.userId, slug: initial.slug, displayName: initial.displayName })
            .onConflictDoNothing({ target: workshopProfiles.ownerId });
          const [row] = await tx
            .select()
            .from(workshopProfiles)
            .where(eq(workshopProfiles.ownerId, ctx.userId));
          if (!row) throw new Error("profile insert left no row");
          return toProfile(row);
        }),
      ),
    update: (ctx, patch) =>
      mapped(() =>
        withUser(ctx, async (tx) => {
          const [row] = await tx
            .update(workshopProfiles)
            .set(patch)
            .where(eq(workshopProfiles.ownerId, ctx.userId))
            .returning();
          return row ? toProfile(row) : undefined;
        }),
      ),
    stats: (ctx) =>
      withApiRole(async (tx) => {
        const rows = (await tx.execute(
          sql`select * from private.workshop_stats(${ctx.userId}::uuid)`,
        )) as unknown as StatsRow[];
        const row = rows[0];
        if (!row) throw new Error("workshop_stats returned no row");
        return toStats(row);
      }),
    publicBySlug: (slug) =>
      withApiRole(async (tx) => {
        const rows = (await tx.execute(
          sql`select * from private.public_workshop(${slug})`,
        )) as unknown as PublicRow[];
        const row = rows[0];
        return row && toPublic(row);
      }),
  };
}

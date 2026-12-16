/** Workshop profile repository port: the caller's own profile row, its computed stats and the public read by slug. */
import type {
  PublicWorkshop,
  UpdateWorkshopProfileInput,
  WorkshopProfile,
  WorkshopStats,
} from "@tafsila/schemas";
import type { AuthContext } from "./token-verifier";

/** Values a first profile starts with. */
export interface NewWorkshopProfile {
  /** Generated link name (the owner can change it until the request link has been on). */
  readonly slug: string;
  /** Starts as the account name. */
  readonly displayName: string;
}

/** The public card without the portfolio, which the portfolio issue adds. */
export type PublicWorkshopRecord = Omit<PublicWorkshop, "portfolio">;

/** Stores workshop profiles; the database applies the access rules (RLS) for the authenticated calls. */
export interface WorkshopProfileRepository {
  /**
   * Reads the caller's profile.
   *
   * @param ctx - Verified caller.
   * @returns The profile, or undefined when none exists yet.
   */
  get(ctx: AuthContext): Promise<WorkshopProfile | undefined>;
  /**
   * Creates the caller's profile when it does not exist (parallel first reads end with one row).
   *
   * @param ctx - Verified caller.
   * @param initial - Starting slug and name.
   * @returns The stored profile.
   * @throws {AppError} WORKSHOP_SLUG_TAKEN when the generated slug is used by someone else.
   */
  create(ctx: AuthContext, initial: NewWorkshopProfile): Promise<WorkshopProfile>;
  /**
   * Changes the given fields of the caller's profile.
   *
   * @param ctx - Verified caller.
   * @param patch - Merged and validated changes.
   * @returns The updated profile, or undefined when none exists.
   * @throws {AppError} WORKSHOP_SLUG_TAKEN, or WORKSHOP_SLUG_LOCKED when the slug changes after the link was on.
   */
  update(ctx: AuthContext, patch: UpdateWorkshopProfileInput): Promise<WorkshopProfile | undefined>;
  /**
   * Computes the caller's stats from her orders, their history and her clients.
   *
   * @param ctx - Verified caller.
   * @returns Delivered pieces, on-time percent (null when no delivered order has a due date) and clients.
   */
  stats(ctx: AuthContext): Promise<WorkshopStats>;
  /**
   * Reads the public card of a workshop whose request link is on. Needs no account.
   *
   * @param slug - The workshop's link name.
   * @returns The public fields and stats, or undefined when the slug is unknown or the link is off.
   */
  publicBySlug(slug: string): Promise<PublicWorkshopRecord | undefined>;
}

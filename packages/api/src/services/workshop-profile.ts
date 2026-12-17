/** Use cases for the workshop profile (FR-WS-16, FR-WS-18): read or create it, change it, read stats and the public card. */
import {
  isValidWorkshopSlug,
  MAX_WORKSHOP_NAME,
  type PublicWorkshop,
  type UpdateWorkshopProfileInput,
  type WorkshopProfile,
  type WorkshopStats,
} from "@tafsila/schemas";
import { AppError, NotFoundError, ValidationError } from "../domain/errors";
import type { ProfileRepository } from "../ports/profile-repository";
import type { AuthContext } from "../ports/token-verifier";
import type { WorkshopProfileRepository } from "../ports/workshop-profile-repository";
import { publicPortfolio, type PortfolioDeps } from "./portfolio";

/** Ports the profile use cases need. */
export interface WorkshopProfileDeps {
  readonly workshopProfiles: WorkshopProfileRepository;
  readonly profiles: ProfileRepository;
}

/** Name of a workshop whose account has no name yet. */
const DEFAULT_NAME = "ورشتي";
/** Characters of the user id used in a generated slug. */
const SLUG_ID_CHARS = 8;

/**
 * Makes the first slug of a workshop: `workshop-` and the start of the user id (the owner can change it later).
 *
 * @param userId - The owner.
 * @returns A valid, practically unique slug.
 */
function generatedSlug(userId: string): string {
  return `workshop-${userId.replaceAll("-", "").slice(0, SLUG_ID_CHARS)}`;
}

/**
 * Reads the caller's profile, creating it from the account name on the first read.
 *
 * @param deps - Profile repositories.
 * @param ctx - Verified caller.
 * @returns The profile.
 */
export async function getWorkshopProfile(
  deps: WorkshopProfileDeps,
  ctx: AuthContext,
): Promise<WorkshopProfile> {
  const existing = await deps.workshopProfiles.get(ctx);
  if (existing) return existing;
  const account = await deps.profiles.get(ctx);
  return deps.workshopProfiles.create(ctx, {
    slug: generatedSlug(ctx.userId),
    displayName: account?.name?.trim().slice(0, MAX_WORKSHOP_NAME) || DEFAULT_NAME,
  });
}

/**
 * Refuses a range whose minimum is above its maximum, after the changes are merged with what is stored.
 *
 * @param merged - Profile with the changes applied.
 * @throws {ValidationError} When a minimum is above its maximum.
 */
function assertRanges(merged: WorkshopProfile): void {
  const fields: Record<string, string> = {};
  const { priceMinPiastres: pMin, priceMaxPiastres: pMax, leadDaysMin: lMin, leadDaysMax: lMax } = merged;
  if (pMin !== null && pMax !== null && pMin > pMax)
    fields.priceMaxPiastres = "Must not be below the minimum price";
  if (lMin !== null && lMax !== null && lMin > lMax)
    fields.leadDaysMax = "Must not be below the minimum lead time";
  if (Object.keys(fields).length > 0) throw new ValidationError(fields);
}

/**
 * Changes the caller's profile. A slug must be valid and not reserved; one the workshop already has is accepted
 * even after it is locked.
 *
 * @param deps - Profile repositories.
 * @param ctx - Verified caller.
 * @param patch - Validated changes.
 * @returns The updated profile.
 * @throws {AppError} WORKSHOP_SLUG_INVALID, WORKSHOP_SLUG_TAKEN or WORKSHOP_SLUG_LOCKED.
 * @throws {ValidationError} When a minimum is above its maximum.
 */
export async function updateWorkshopProfile(
  deps: WorkshopProfileDeps,
  ctx: AuthContext,
  patch: UpdateWorkshopProfileInput,
): Promise<WorkshopProfile> {
  const current = await getWorkshopProfile(deps, ctx);
  if (patch.slug !== undefined && patch.slug !== current.slug && !isValidWorkshopSlug(patch.slug)) {
    throw new AppError("WORKSHOP_SLUG_INVALID");
  }
  assertRanges({ ...current, ...patch });
  const { slug, ...rest } = patch;
  const changes = slug === undefined || slug === current.slug ? rest : patch;
  const updated = await deps.workshopProfiles.update(ctx, changes);
  if (!updated) throw new NotFoundError("workshop profile");
  return updated;
}

/**
 * Computes the caller's stats.
 *
 * @param deps - Profile repositories.
 * @param ctx - Verified caller.
 * @returns Delivered pieces, on-time percent and clients.
 */
export function getWorkshopStats(deps: WorkshopProfileDeps, ctx: AuthContext): Promise<WorkshopStats> {
  return deps.workshopProfiles.stats(ctx);
}

/**
 * Reads the public card of a workshop by its link name.
 *
 * @param deps - Profile repository and the public switch.
 * @param slug - Link name from the URL.
 * @returns The public fields, stats and the portfolio (signed photo URLs and captions).
 * @throws {NotFoundError} When public links are off, the slug is unknown or the workshop's request link is off (all look the same).
 */
export async function getPublicWorkshop(
  deps: Pick<WorkshopProfileDeps, "workshopProfiles"> &
    Pick<PortfolioDeps, "portfolio" | "orderPhotoStorage"> & { readonly requestLinkPublicEnabled: boolean },
  slug: string,
): Promise<PublicWorkshop> {
  if (!deps.requestLinkPublicEnabled || !isValidWorkshopSlug(slug)) throw new NotFoundError("workshop");
  const record = await deps.workshopProfiles.publicBySlug(slug);
  if (!record) throw new NotFoundError("workshop");
  return { ...record, portfolio: await publicPortfolio(deps, slug) };
}

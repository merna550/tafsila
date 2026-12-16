/** In-memory workshop profile repository for tests and `pnpm api:test`; slugs, the slug lock and stats behave like the database. */
import type { WorkshopProfile, WorkshopStats } from "@tafsila/schemas";
import { cairoDay } from "../../domain/cairo-day";
import { AppError } from "../../domain/errors";
import type { WorkshopProfileRepository } from "../../ports/workshop-profile-repository";
import type { MemoryStore } from "./memory-store";

/** Fields a profile starts with besides the slug and the name. */
const EMPTY_PROFILE = {
  slugLocked: false,
  phone: null,
  area: null,
  address: null,
  bio: null,
  specialties: [],
  priceMinPiastres: null,
  priceMaxPiastres: null,
  leadDaysMin: null,
  leadDaysMax: null,
  yearsExperience: null,
  acceptsBulk: false,
  requestLinkEnabled: false,
  hourlyRatePiastres: null,
  overheadPercent: 0,
} as const;

/**
 * Computes the stats of one workshop from the fake tables, the way `private.workshop_stats` does.
 *
 * @param store - Shared fake database.
 * @param ownerId - The workshop owner.
 * @returns Delivered pieces, on-time percent (null when no delivered order has a due date) and clients.
 */
export function memoryWorkshopStats(store: MemoryStore, ownerId: string): WorkshopStats {
  const delivered = store.orders.filter((o) => o.ownerId === ownerId && o.stage === "delivered");
  const dated = delivered.flatMap((order) => {
    const move = store.orderEvents
      .filter(
        (e) =>
          e.orderId === order.id && e.toStage === "delivered" && (e.kind === "created" || e.kind === "stage"),
      )
      .at(-1);
    return order.dueDate && move
      ? [{ dueDate: order.dueDate, deliveredOn: cairoDay(new Date(move.at)) }]
      : [];
  });
  const onTime = dated.filter((d) => d.deliveredOn <= d.dueDate).length;
  return {
    deliveredPieces: delivered.length,
    onTimePercent: dated.length === 0 ? null : Math.round((100 * onTime) / dated.length),
    clientsCount: store.clients.filter((c) => c.ownerId === ownerId).length,
  };
}

/**
 * Creates the in-memory workshop profile repository.
 *
 * @param store - Shared fake database.
 * @returns A WorkshopProfileRepository.
 */
export function createMemoryWorkshopProfileRepository(store: MemoryStore): WorkshopProfileRepository {
  /**
   * Refuses a slug that another workshop uses.
   *
   * @param slug - Candidate slug.
   * @param ownerId - The workshop that wants it.
   * @throws {AppError} WORKSHOP_SLUG_TAKEN.
   */
  const assertSlugFree = (slug: string, ownerId: string) => {
    for (const [owner, row] of store.workshopProfiles) {
      if (owner !== ownerId && row.slug === slug) throw new AppError("WORKSHOP_SLUG_TAKEN");
    }
  };
  return {
    get: (ctx) => Promise.resolve(store.workshopProfiles.get(ctx.userId)),
    create(ctx, initial) {
      const existing = store.workshopProfiles.get(ctx.userId);
      if (existing) return Promise.resolve(existing);
      assertSlugFree(initial.slug, ctx.userId);
      const row: WorkshopProfile = {
        ...EMPTY_PROFILE,
        specialties: [],
        slug: initial.slug,
        displayName: initial.displayName,
      };
      store.workshopProfiles.set(ctx.userId, row);
      return Promise.resolve(row);
    },
    update(ctx, patch) {
      const current = store.workshopProfiles.get(ctx.userId);
      if (!current) return Promise.resolve(undefined);
      if (patch.slug !== undefined && patch.slug !== current.slug) {
        if (current.slugLocked) throw new AppError("WORKSHOP_SLUG_LOCKED");
        assertSlugFree(patch.slug, ctx.userId);
      }
      const next = { ...current, ...patch };
      const row: WorkshopProfile = { ...next, slugLocked: current.slugLocked || next.requestLinkEnabled };
      store.workshopProfiles.set(ctx.userId, row);
      return Promise.resolve(row);
    },
    stats: (ctx) => Promise.resolve(memoryWorkshopStats(store, ctx.userId)),
    publicBySlug(slug) {
      for (const [ownerId, row] of store.workshopProfiles) {
        if (row.slug !== slug || !row.requestLinkEnabled) continue;
        return Promise.resolve({
          slug: row.slug,
          displayName: row.displayName,
          area: row.area,
          bio: row.bio,
          specialties: row.specialties,
          priceMinPiastres: row.priceMinPiastres,
          priceMaxPiastres: row.priceMaxPiastres,
          leadDaysMin: row.leadDaysMin,
          leadDaysMax: row.leadDaysMax,
          yearsExperience: row.yearsExperience,
          acceptsBulk: row.acceptsBulk,
          stats: memoryWorkshopStats(store, ownerId),
        });
      }
      return Promise.resolve(undefined);
    },
  };
}

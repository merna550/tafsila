/** In-memory portfolio repository for tests and `pnpm api:test`; the 24 limit, duplicates and the public read behave like the database. */
import { MAX_PORTFOLIO_ITEMS } from "@tafsila/schemas";
import { AppError } from "../../domain/errors";
import type { PortfolioRepository, PortfolioRow } from "../../ports/portfolio-repository";
import type { MemoryStore, PortfolioRowWithOwner } from "./memory-store";

/** Most delivered orders the pick list returns. */
const CANDIDATE_LIMIT = 50;

/**
 * Drops the owner of a stored item.
 *
 * @param row - Stored item.
 * @returns The item the port returns.
 */
function toRow(row: PortfolioRowWithOwner): PortfolioRow {
  return {
    id: row.id,
    orderId: row.orderId,
    photoPath: row.photoPath,
    caption: row.caption,
    position: row.position,
  };
}

/**
 * Creates the in-memory portfolio repository.
 *
 * @param store - Shared fake database.
 * @returns A PortfolioRepository.
 */
export function createMemoryPortfolioRepository(store: MemoryStore): PortfolioRepository {
  /**
   * The caller's items in order.
   *
   * @param ownerId - The workshop owner.
   * @returns The stored rows.
   */
  const own = (ownerId: string) =>
    store.portfolioItems.filter((row) => row.ownerId === ownerId).sort((a, b) => a.position - b.position);
  return {
    list: (ctx) => Promise.resolve(own(ctx.userId).map(toRow)),
    add(ctx, item) {
      const rows = own(ctx.userId);
      if (rows.length >= MAX_PORTFOLIO_ITEMS) return Promise.reject(new AppError("PORTFOLIO_LIMIT"));
      if (rows.some((row) => row.photoPath === item.photoPath)) {
        return Promise.reject(new AppError("PORTFOLIO_DUPLICATE"));
      }
      const row: PortfolioRowWithOwner = {
        ...item,
        id: crypto.randomUUID(),
        ownerId: ctx.userId,
        position: Math.max(-1, ...rows.map((r) => r.position)) + 1,
      };
      store.portfolioItems.push(row);
      return Promise.resolve(toRow(row));
    },
    remove(ctx, id) {
      const row = store.portfolioItems.find((r) => r.id === id && r.ownerId === ctx.userId);
      if (!row) return Promise.resolve(undefined);
      store.portfolioItems = store.portfolioItems.filter((r) => r !== row);
      return Promise.resolve(toRow(row));
    },
    removeByPath(ctx, photoPath) {
      store.portfolioItems = store.portfolioItems.filter(
        (r) => !(r.ownerId === ctx.userId && r.photoPath === photoPath),
      );
      return Promise.resolve();
    },
    reorder(ctx, ids) {
      const rows = own(ctx.userId);
      const same = rows.length === ids.length && rows.every((row) => ids.includes(row.id));
      if (!same) return Promise.resolve(false);
      store.portfolioItems = store.portfolioItems.map((row) =>
        row.ownerId === ctx.userId ? { ...row, position: ids.indexOf(row.id) } : row,
      );
      return Promise.resolve(true);
    },
    candidates: (ctx) =>
      Promise.resolve(
        store.orders
          .filter((o) => o.ownerId === ctx.userId && o.stage === "delivered")
          .map((o) => ({ orderId: o.id, title: o.title, photoPaths: store.orderPhotoPaths.get(o.id) ?? [] }))
          .filter((o) => o.photoPaths.length > 0)
          .slice(0, CANDIDATE_LIMIT),
      ),
    publicBySlug(slug) {
      for (const [ownerId, profile] of store.workshopProfiles) {
        if (profile.slug !== slug || !profile.requestLinkEnabled) continue;
        return Promise.resolve(
          own(ownerId).map((row) => ({ id: row.id, photoPath: row.photoPath, caption: row.caption })),
        );
      }
      return Promise.resolve([]);
    },
  };
}

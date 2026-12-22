/** In-memory incoming request repository for tests and `pnpm api:test`; the cap, the link switch and expiry behave like the database functions. */
import { MAX_REQUESTS_PER_DAY, REQUEST_RETENTION_DAYS } from "@tafsila/schemas";
import { AppError } from "../../domain/errors";
import type { Clock } from "../../ports/clock";
import type { IncomingRequestRepository } from "../../ports/incoming-request-repository";
import { createMemoryOwnerRequestMethods } from "./incoming-request-repository.owner";
import type { MemoryStore } from "./memory-store";

/** Milliseconds in one day. */
const DAY_MS = 86_400_000;

/**
 * Creates the in-memory incoming request repository.
 *
 * @param store - Shared fake database.
 * @param clock - Time source (the cap window and the expiry date).
 * @returns An IncomingRequestRepository.
 */
export function createMemoryIncomingRequestRepository(
  store: MemoryStore,
  clock: Clock,
): IncomingRequestRepository {
  return {
    ...createMemoryOwnerRequestMethods(store, clock),
    create(input) {
      const owner = [...store.workshopProfiles].find(
        ([, p]) => p.slug === input.slug && p.requestLinkEnabled,
      );
      if (!owner) return Promise.resolve(undefined);
      const ownerId = owner[0];
      const now = clock.now();
      const recent = store.incomingRequests.filter(
        (r) => r.ownerId === ownerId && new Date(r.createdAt).getTime() > now.getTime() - DAY_MS,
      );
      if (recent.length >= MAX_REQUESTS_PER_DAY) throw new AppError("REQUESTS_LIMIT_REACHED");
      const photoPaths = input.photoExtensions.map((ext, i) => `${ownerId}/${input.id}/${i + 1}.${ext}`);
      store.incomingRequests.push({
        id: input.id,
        ownerId,
        name: input.name,
        phone: input.phone,
        piece: input.piece,
        note: input.note,
        neededBy: input.neededBy,
        measurements: input.measurements,
        photoPaths,
        status: "new",
        createdAt: now.toISOString(),
        expiresAt: new Date(now.getTime() + REQUEST_RETENTION_DAYS * DAY_MS).toISOString(),
      });
      return Promise.resolve({ id: input.id, ownerId, photoPaths });
    },
    listExpired: (now, limit) =>
      Promise.resolve(
        store.incomingRequests
          .filter((r) => r.status !== "accepted" && new Date(r.expiresAt).getTime() < now.getTime())
          .sort((a, b) => a.expiresAt.localeCompare(b.expiresAt))
          .slice(0, limit)
          .map((r) => ({ id: r.id, ownerId: r.ownerId })),
      ),
    deleteMany(ids) {
      const before = store.incomingRequests.length;
      store.incomingRequests = store.incomingRequests.filter(
        (r) => !(ids.includes(r.id) && r.status !== "accepted"),
      );
      return Promise.resolve(before - store.incomingRequests.length);
    },
  };
}

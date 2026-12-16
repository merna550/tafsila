/** Use cases of the public request link (FR-WS-18): take a request from a client without an account, and delete the expired ones. */
import {
  isValidWorkshopSlug,
  type CreateIncomingRequestInput,
  type CreateIncomingRequestResponse,
} from "@tafsila/schemas";
import { normalizeClientPhone } from "@tafsila/utils";
import { AppError, NotFoundError } from "../domain/errors";
import { givenMeasurements, planRequestPhotos } from "../domain/incoming-request";
import type { Clock } from "../ports/clock";
import type { IncomingRequestRepository } from "../ports/incoming-request-repository";
import type { PhotoStorage } from "../ports/photo-storage";

/** Ports the public request needs. */
export interface IncomingRequestDeps {
  readonly incomingRequests: IncomingRequestRepository;
  readonly requestPhotoStorage: PhotoStorage;
  /** Whether public request links are served at all (REQUEST_LINK_PUBLIC_ENABLED). */
  readonly requestLinkPublicEnabled: boolean;
}

/** Ports the cleanup needs. */
export interface ExpireRequestsDeps {
  readonly incomingRequests: IncomingRequestRepository;
  readonly requestPhotoStorage: PhotoStorage;
  readonly clock: Clock;
}

/** Most expired requests one cleanup run takes; the daily run repeats until none are left. */
const EXPIRE_BATCH = 200;

/**
 * Takes a request sent through a workshop's public link and signs the uploads of its photos. Nothing stored is returned.
 * A filled honeypot field ends in the same answer without storing anything.
 *
 * @param deps - Request repository, photo storage and the public switch.
 * @param slug - Link name from the URL (checked before it reaches the database).
 * @param input - Validated body.
 * @returns `ok` and one signed upload per declared photo (none for a dropped request).
 * @throws {NotFoundError} When the links are off, the slug is invalid or unknown, or the workshop's link is off (all look the same).
 * @throws {AppError} CLIENT_PHONE_INVALID, PHOTO_LIMIT_REACHED, PHOTO_TYPE_NOT_ALLOWED, PHOTO_TOO_LARGE or REQUESTS_LIMIT_REACHED.
 */
export async function createIncomingRequest(
  deps: IncomingRequestDeps,
  slug: string,
  input: CreateIncomingRequestInput,
): Promise<CreateIncomingRequestResponse> {
  if (!deps.requestLinkPublicEnabled || !isValidWorkshopSlug(slug)) throw new NotFoundError("workshop");
  const phone = normalizeClientPhone(input.phone);
  if (!phone) throw new AppError("CLIENT_PHONE_INVALID");
  const photoExtensions = planRequestPhotos(input.photos);
  if (input.website) return { ok: true, uploadUrls: [] };
  const stored = await deps.incomingRequests.create({
    id: crypto.randomUUID(),
    slug,
    name: input.name,
    phone,
    piece: input.piece,
    note: input.note || null,
    neededBy: input.neededBy ?? null,
    measurements: givenMeasurements(input.measurements),
    photoExtensions,
  });
  if (!stored) throw new NotFoundError("workshop");
  // The request is stored. If signing fails it must not become a 500 (the client would retry and burn cap slots):
  // the request stays, the answer has no upload URLs, and the page tells the client the photos did not go (ADR-441).
  const signed = await deps.requestPhotoStorage.createUploadUrls(stored.photoPaths).catch(() => []);
  return { ok: true, uploadUrls: signed.map((upload, index) => ({ index, signedUrl: upload.signedUrl })) };
}

/**
 * Deletes the requests nobody accepted whose time is up, with their photo folders: photos first; a request whose folder could not be cleaned keeps its row and is retried the next night, the rest of the batch goes on.
 *
 * @param deps - Request repository, photo storage and the clock.
 * @returns How many requests were deleted.
 */
export async function expireIncomingRequests(deps: ExpireRequestsDeps): Promise<number> {
  const expired = await deps.incomingRequests.listExpired(deps.clock.now(), EXPIRE_BATCH);
  const cleaned: string[] = [];
  for (const request of expired) {
    try {
      await deps.requestPhotoStorage.removeFolder(request.ownerId, request.id);
      cleaned.push(request.id);
    } catch {
      // One failing folder must not stop the batch; its row stays and the next night retries it.
    }
  }
  return deps.incomingRequests.deleteMany(cleaned);
}

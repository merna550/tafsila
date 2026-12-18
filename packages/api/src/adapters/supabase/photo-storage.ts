/** PhotoStorage on the Supabase Storage REST API (a private bucket: design-photos or order-photos): signed upload and read URLs and removal. */
import type { PhotoStorage } from "../../ports/photo-storage";
import { encodeObjectPath, type StorageRest } from "./storage-rest";

/** The private bucket that holds design photos (ADR-021). */
export const DESIGN_PHOTOS_BUCKET = "design-photos";

/** The private bucket that holds order photos (FR-WS-17). */
export const ORDER_PHOTOS_BUCKET = "order-photos";

/** The private bucket that holds photos sent through public request links (FR-WS-18). */
export const REQUEST_PHOTOS_BUCKET = "request-photos";

/** A UUID segment; user and design ids are checked before they build a listing prefix. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One entry of the batch sign answer. */
interface SignedEntry {
  readonly path: string;
  readonly signedURL: string | null;
}

/**
 * Creates the Storage-backed PhotoStorage for one bucket.
 *
 * @param storage - The admin Storage client.
 * @param bucketName - Private bucket to use (defaults to design photos).
 * @returns A PhotoStorage.
 */
export function createSupabasePhotoStorage(
  storage: StorageRest,
  bucketName: string = DESIGN_PHOTOS_BUCKET,
): PhotoStorage {
  const bucket = encodeURIComponent(bucketName);
  return {
    bucket: bucketName,
    createUploadUrls: (paths) =>
      Promise.all(
        paths.map(async (path) => {
          const response = await storage.call(
            `/object/upload/sign/${bucket}/${encodeObjectPath(path)}`,
            { method: "POST", body: {} },
            { "x-upsert": "true" },
          );
          const { url } = (await response.json()) as { url: string };
          const signedUrl = `${storage.root}${url}`;
          return { path, signedUrl, token: new URL(signedUrl).searchParams.get("token") ?? "" };
        }),
      ),
    async signedReadUrls(paths, expiresInSeconds) {
      if (paths.length === 0) return [];
      const response = await storage.call(`/object/sign/${bucket}`, {
        method: "POST",
        body: { expiresIn: expiresInSeconds, paths },
      });
      const entries = (await response.json()) as SignedEntry[];
      return entries.flatMap((entry) =>
        entry.signedURL ? [{ path: entry.path, url: `${storage.root}${entry.signedURL}` }] : [],
      );
    },
    remove: (paths) => storage.removePaths(bucketName, paths),
    countFiles: async (prefix) => (await storage.listFiles(bucketName, prefix)).length,
    async copy(from, to, destination) {
      await storage.call("/object/copy", {
        method: "POST",
        body: {
          bucketId: bucketName,
          sourceKey: from,
          destinationKey: to,
          ...(destination?.bucket ? { destinationBucket: destination.bucket } : {}),
        },
      });
    },
    async removeFolder(userId, folderId) {
      if (!UUID.test(userId) || !UUID.test(folderId)) throw new Error("removeFolder needs UUID ids");
      const prefix = `${userId}/${folderId}`;
      await storage.removePaths(bucketName, await storage.listFiles(bucketName, prefix));
    },
  };
}

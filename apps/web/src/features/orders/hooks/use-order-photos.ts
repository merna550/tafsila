"use client";
/** Hooks for an order's photos: list with signed read URLs, add (scale, sign, upload) and remove (FR-WS-17). */
import {
  orderPhotosResponseSchema,
  orderPhotoUploadSchema,
  type OrderPhotosResponse,
} from "@tafsila/schemas";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { z } from "zod";
import { apiRequest, uploadToSignedUrl } from "@/shared/api";
import { preparePhoto } from "@/shared/image-prepare";
import { orderKeys } from "./query-keys";

/** Time before the list is refetched: under the 5 minutes the read URLs last. */
const PHOTO_STALE_MS = 240_000;

/**
 * Key of the photos of one order (under the order's key, so any order refresh also refreshes them).
 *
 * @param id - Order id.
 * @returns The query key.
 */
function photosKey(id: string): readonly ["orders", string, "photos"] {
  return [...orderKeys.detail(id), "photos"] as const;
}

/**
 * Loads the photos of one order; the read URLs last 5 minutes, so the list is refetched after that.
 *
 * @param id - Order id.
 * @returns The TanStack query holding the photos.
 */
export function useOrderPhotos(id: string): UseQueryResult<OrderPhotosResponse> {
  return useQuery({
    queryKey: photosKey(id),
    queryFn: ({ signal }) =>
      apiRequest(`/orders/${id}/photos`, { schema: orderPhotosResponseSchema, signal }),
    staleTime: PHOTO_STALE_MS,
  });
}

/**
 * Adds one photo: the browser scales it to at most 1600 px, the API signs an upload, the file goes straight to storage.
 * When the upload fails the recorded path is removed again so the order does not keep an empty place.
 *
 * @param id - Order id.
 * @param file - The chosen file.
 * @throws {ImagePrepareError} When the file cannot be read or scaled.
 * @throws {ApiError} When signing or uploading fails.
 */
export async function addOrderPhoto(id: string, file: File): Promise<void> {
  const blob = await preparePhoto(file);
  const upload = await apiRequest(`/orders/${id}/photos`, {
    method: "POST",
    body: { contentType: blob.type, sizeBytes: blob.size },
    schema: orderPhotoUploadSchema,
  });
  try {
    await uploadToSignedUrl(upload.signedUrl, blob);
  } catch (error) {
    await apiRequest(`/orders/${id}/photos/${upload.index}`, {
      method: "DELETE",
      schema: z.undefined(),
    }).catch(() => undefined);
    throw error;
  }
}

/**
 * Hook around {@link addOrderPhoto} that refreshes the photo list afterwards.
 *
 * @param id - Order id.
 * @returns The mutation; its variable is the chosen file.
 */
export function useAddOrderPhoto(id: string): UseMutationResult<void, Error, File> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => addOrderPhoto(id, file),
    onSettled: () => queryClient.invalidateQueries({ queryKey: photosKey(id) }),
  });
}

/**
 * Removes the photo at a position; the ones after it move up.
 *
 * @param id - Order id.
 * @returns The mutation; its variable is the position.
 */
export function useRemoveOrderPhoto(id: string): UseMutationResult<undefined, Error, number> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (index: number) =>
      apiRequest(`/orders/${id}/photos/${index}`, { method: "DELETE", schema: z.undefined() }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: photosKey(id) }),
  });
}

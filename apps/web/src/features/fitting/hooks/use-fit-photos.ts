"use client";
/** Hooks for the two fitting photos (front and back): list with signed read URLs, add one (scale, sign, upload) and remove one. */
import {
  fitPhotosResponseSchema,
  fitPhotoUploadSchema,
  type FitPhotoSlot,
  type FitPhotosResponse,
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
import { fitKeys } from "./query-keys";

/** Time before the list is refetched: under the 5 minutes the read URLs last. */
const PHOTO_STALE_MS = 240_000;

/** What {@link useAddFitPhoto} takes. */
export interface AddFitPhotoVariables {
  /** Front or back. */
  readonly slot: FitPhotoSlot;
  /** The chosen file. */
  readonly file: File;
}

/**
 * Loads the fitting photos of one order.
 *
 * @param orderId - Order id.
 * @returns The TanStack query.
 */
export function useFitPhotos(orderId: string): UseQueryResult<FitPhotosResponse> {
  return useQuery({
    queryKey: fitKeys.photos(orderId),
    queryFn: ({ signal }) =>
      apiRequest(`/orders/${orderId}/fit-photos`, { schema: fitPhotosResponseSchema, signal }),
    staleTime: PHOTO_STALE_MS,
  });
}

/**
 * Adds or replaces one fitting photo: scaled in the browser, signed by the API, sent straight to storage.
 *
 * @param orderId - Order id.
 * @returns The mutation.
 */
export function useAddFitPhoto(orderId: string): UseMutationResult<void, Error, AddFitPhotoVariables> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ slot, file }: AddFitPhotoVariables) => {
      const blob = await preparePhoto(file);
      const upload = await apiRequest(`/orders/${orderId}/fit-photos`, {
        method: "POST",
        body: { slot, contentType: blob.type, sizeBytes: blob.size },
        schema: fitPhotoUploadSchema,
      });
      try {
        await uploadToSignedUrl(upload.signedUrl, blob);
      } catch (error) {
        await apiRequest(`/orders/${orderId}/fit-photos/${slot}`, {
          method: "DELETE",
          schema: z.undefined(),
        }).catch(() => undefined);
        throw error;
      }
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: fitKeys.photos(orderId) }),
  });
}

/**
 * Removes the photo of one slot.
 *
 * @param orderId - Order id.
 * @returns The mutation; its variable is the slot.
 */
export function useRemoveFitPhoto(orderId: string): UseMutationResult<undefined, Error, FitPhotoSlot> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (slot: FitPhotoSlot) =>
      apiRequest(`/orders/${orderId}/fit-photos/${slot}`, { method: "DELETE", schema: z.undefined() }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: fitKeys.photos(orderId) }),
  });
}

"use client";
/** Hook for the photos of one design with signed read URLs, refreshed before they expire (FR-DES-01). */
import { designPhotosResponseSchema, type DesignPhotosResponse } from "@tafsila/schemas";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { designKeys } from "@/entities/design/design-keys";
import { apiRequest } from "@/shared/api";

/** Time after which the list is refetched: under the 5 minutes the read URLs last. */
const PHOTO_REFRESH_MS = 240_000;

/**
 * Loads the photos of one design; the list is refetched every 4 minutes and when the tab is focused, so a screen left open never shows an expired URL.
 *
 * @param designId - Design id.
 * @returns The TanStack query holding the photos.
 */
export function useDesignPhotos(designId: string): UseQueryResult<DesignPhotosResponse> {
  return useQuery({
    queryKey: designKeys.photos(designId),
    queryFn: ({ signal }) =>
      apiRequest(`/designs/${designId}/photos`, { schema: designPhotosResponseSchema, signal }),
    staleTime: PHOTO_REFRESH_MS,
    refetchInterval: PHOTO_REFRESH_MS,
    refetchOnWindowFocus: true,
  });
}

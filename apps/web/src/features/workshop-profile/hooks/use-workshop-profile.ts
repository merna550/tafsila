"use client";
/** Hooks for the profile screen: the profile, its computed stats and the save. */
import {
  workshopProfileSchema,
  workshopStatsSchema,
  type UpdateWorkshopProfileInput,
  type WorkshopProfile,
  type WorkshopStats,
} from "@tafsila/schemas";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";

/** Query keys of the profile and its stats. */
export const profileKeys = { profile: ["workshop-profile"], stats: ["workshop-profile", "stats"] } as const;

/**
 * Loads the profile (created from the account name on the first read).
 *
 * @returns The query.
 */
export function useWorkshopProfile(): UseQueryResult<WorkshopProfile> {
  return useQuery({
    queryKey: profileKeys.profile,
    queryFn: ({ signal }) => apiRequest("/workshop/profile", { schema: workshopProfileSchema, signal }),
  });
}

/**
 * Loads the stats computed from the workshop's own work (never edited).
 *
 * @returns The query.
 */
export function useWorkshopStats(): UseQueryResult<WorkshopStats> {
  return useQuery({
    queryKey: profileKeys.stats,
    queryFn: ({ signal }) => apiRequest("/workshop/profile/stats", { schema: workshopStatsSchema, signal }),
  });
}

/**
 * Saves the profile and puts the answer in the cache.
 *
 * @returns The mutation; its variable is the changes.
 */
export function useSaveWorkshopProfile(): UseMutationResult<
  WorkshopProfile,
  Error,
  UpdateWorkshopProfileInput
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: UpdateWorkshopProfileInput) =>
      apiRequest("/workshop/profile", { method: "PUT", body: patch, schema: workshopProfileSchema }),
    onSuccess: (profile) => queryClient.setQueryData(profileKeys.profile, profile),
  });
}

"use client";
/** Hook that loads the public card of a workshop by its link name (no sign-in). */
import { publicWorkshopSchema, type PublicWorkshop } from "@tafsila/schemas";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";

/**
 * Loads the public card.
 *
 * @param slug - The workshop's link name from the URL.
 * @returns The TanStack query holding the card; a 404 error means the link is off or unknown.
 */
export function usePublicWorkshop(slug: string): UseQueryResult<PublicWorkshop> {
  return useQuery({
    queryKey: ["public-workshop", slug],
    queryFn: ({ signal }) =>
      apiRequest(`/public/workshops/${slug}`, { schema: publicWorkshopSchema, signal }),
    retry: false,
  });
}

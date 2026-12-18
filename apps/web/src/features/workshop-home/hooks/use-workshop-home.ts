"use client";
/** Hook that loads the workshop home numbers. */
import { workshopHomeSchema, type WorkshopHome } from "@tafsila/schemas";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";

/** Query key of the home. */
const WORKSHOP_HOME_KEY = ["workshop-home"] as const;

/**
 * Loads the numbers of the home screen in one call.
 *
 * @returns The query; its data is the home body.
 */
export function useWorkshopHome(): UseQueryResult<WorkshopHome> {
  return useQuery({
    queryKey: WORKSHOP_HOME_KEY,
    queryFn: ({ signal }) => apiRequest("/workshop/home", { schema: workshopHomeSchema, signal }),
  });
}

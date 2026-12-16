"use client";
/** Hook that loads the design an order is linked to (its title), when it has one. */
import { designDetailSchema, type DesignDetail } from "@tafsila/schemas";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";

/**
 * Loads one design.
 *
 * @param id - Design id; null waits (an order with no linked pattern).
 * @returns The TanStack query holding the design.
 */
export function useOrderDesign(id: string | null): UseQueryResult<DesignDetail> {
  return useQuery({
    queryKey: ["designs", "order-link", id ?? ""] as const,
    enabled: id !== null,
    queryFn: ({ signal }) => apiRequest(`/designs/${id ?? ""}`, { schema: designDetailSchema, signal }),
  });
}

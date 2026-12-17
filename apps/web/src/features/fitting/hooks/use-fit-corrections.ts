"use client";
/** Hooks for an order's fit corrections: load them with the preview, replace the list, and apply them to the pattern (FR-WS-21, FR-WS-22). */
import {
  applyFitCorrectionsResultSchema,
  fitCorrectionsResponseSchema,
  type ApplyFitCorrectionsResult,
  type FitCorrectionInput,
  type FitCorrectionsResponse,
} from "@tafsila/schemas";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { clientKeys } from "@/features/clients";
import { orderKeys } from "@/features/orders";
import { versionKeys } from "@/features/pattern-versions";
import { apiRequest } from "@/shared/api";
import { fitKeys } from "./query-keys";

/**
 * Loads the pending corrections, the linked pattern and what applying them would change.
 *
 * @param orderId - Order id.
 * @returns The TanStack query.
 */
export function useFitCorrections(orderId: string): UseQueryResult<FitCorrectionsResponse> {
  return useQuery({
    queryKey: fitKeys.corrections(orderId),
    queryFn: ({ signal }) =>
      apiRequest(`/orders/${orderId}/fit-corrections`, { schema: fitCorrectionsResponseSchema, signal }),
  });
}

/**
 * Replaces the pending corrections; the answer (with the new preview) goes straight into the cache.
 *
 * @param orderId - Order id.
 * @returns The mutation; its variable is the full list.
 */
export function useSaveFitCorrections(
  orderId: string,
): UseMutationResult<FitCorrectionsResponse, Error, readonly FitCorrectionInput[]> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (corrections: readonly FitCorrectionInput[]) =>
      apiRequest(`/orders/${orderId}/fit-corrections`, {
        method: "PUT",
        body: { corrections },
        schema: fitCorrectionsResponseSchema,
      }),
    onSuccess: (data) => queryClient.setQueryData(fitKeys.corrections(orderId), data),
  });
}

/**
 * Applies the pending corrections: a new measurement set and a new pattern version.
 *
 * @param orderId - Order id.
 * @returns The mutation; its variable says whether the client's newest set is updated.
 */
export function useApplyFitCorrections(
  orderId: string,
): UseMutationResult<ApplyFitCorrectionsResult, Error, boolean> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (updateClient: boolean) =>
      apiRequest(`/orders/${orderId}/fit-corrections/apply`, {
        method: "POST",
        body: { updateClient },
        schema: applyFitCorrectionsResultSchema,
      }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: fitKeys.corrections(orderId) }),
        queryClient.invalidateQueries({ queryKey: orderKeys.all }),
        queryClient.invalidateQueries({ queryKey: versionKeys.all }),
        queryClient.invalidateQueries({ queryKey: clientKeys.all }),
      ]),
  });
}

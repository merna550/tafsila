"use client";
/** Hooks for the hint card: what her last orders all corrected the same way, and accepting it as her permanent measurement. */
import {
  correctionHintsResponseSchema,
  measurementSetSchema,
  type CorrectionHint,
  type MeasurementSet,
} from "@tafsila/schemas";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { clientKeys } from "@/features/clients";
import { apiRequest } from "@/shared/api";
import { fitKeys } from "./query-keys";

/**
 * Loads the hints of one client.
 *
 * @param clientId - Client id.
 * @returns The query; its data is the hints.
 */
export function useCorrectionHints(clientId: string): UseQueryResult<CorrectionHint[]> {
  return useQuery({
    queryKey: fitKeys.hints(clientId),
    queryFn: async ({ signal }) =>
      (
        await apiRequest(`/clients/${clientId}/correction-hints`, {
          schema: correctionHintsResponseSchema,
          signal,
        })
      ).hints,
  });
}

/**
 * Saves a hint's suggested value as the client's newest measurement set.
 *
 * @param clientId - Client id.
 * @returns The mutation; its variable is the measurement key.
 */
export function useAcceptCorrectionHint(clientId: string): UseMutationResult<MeasurementSet, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (key: string) =>
      apiRequest(`/clients/${clientId}/correction-hints/${key}/accept`, {
        method: "POST",
        schema: measurementSetSchema,
      }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: fitKeys.hints(clientId) }),
        queryClient.invalidateQueries({ queryKey: clientKeys.all }),
      ]),
  });
}

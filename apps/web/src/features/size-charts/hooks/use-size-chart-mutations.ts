"use client";
/** Hooks that create, replace, grade and delete a chart; each refreshes the cached charts when it succeeds. */
import {
  workshopSizeChartResultSchema,
  type CreateSizeChartInput,
  type GradeSizeChartInput,
  type UpdateWorkshopSizeChartInput,
  type WorkshopSizeChartResult,
} from "@tafsila/schemas";
import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { z } from "zod";
import { apiRequest } from "@/shared/api";
import { sizeChartKeys } from "./use-size-charts";

/**
 * Returns a function that marks every cached chart as stale.
 *
 * @returns The invalidation function.
 */
function useInvalidate(): () => Promise<void> {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: sizeChartKeys.all });
}

/**
 * Creates a chart from the standard chart, a copy or a CSV file.
 *
 * @returns The mutation; its result is the new chart with warnings.
 */
export function useCreateSizeChart(): UseMutationResult<
  WorkshopSizeChartResult,
  Error,
  CreateSizeChartInput
> {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: CreateSizeChartInput) =>
      apiRequest("/size-charts", { method: "POST", body, schema: workshopSizeChartResultSchema }),
    onSuccess: invalidate,
  });
}

/**
 * Replaces one chart (a cell edit sends the whole chart).
 *
 * @param id - Chart id.
 * @returns The mutation.
 */
export function useReplaceSizeChart(
  id: string,
): UseMutationResult<WorkshopSizeChartResult, Error, UpdateWorkshopSizeChartInput> {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: UpdateWorkshopSizeChartInput) =>
      apiRequest(`/size-charts/${id}`, { method: "PUT", body, schema: workshopSizeChartResultSchema }),
    onSuccess: invalidate,
  });
}

/**
 * Grades one chart from its base size and saves it.
 *
 * @param id - Chart id.
 * @returns The mutation; its variable is the steps by measurement.
 */
export function useGradeSizeChart(
  id: string,
): UseMutationResult<WorkshopSizeChartResult, Error, GradeSizeChartInput["steps"]> {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (steps: GradeSizeChartInput["steps"]) =>
      apiRequest(`/size-charts/${id}/grade`, {
        method: "POST",
        body: { steps, apply: true },
        schema: workshopSizeChartResultSchema,
      }),
    onSuccess: invalidate,
  });
}

/**
 * Deletes one chart.
 *
 * @param id - Chart id.
 * @returns The mutation.
 */
export function useDeleteSizeChart(id: string): UseMutationResult<void, Error, void> {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: async () => {
      await apiRequest(`/size-charts/${id}`, { method: "DELETE", schema: z.unknown() });
    },
    onSuccess: invalidate,
  });
}

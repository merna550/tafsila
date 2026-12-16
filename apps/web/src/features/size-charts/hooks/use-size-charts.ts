"use client";
/** Hooks that load the workshop's size charts: the list (the standard chart comes first with `isSystem`) and one chart. */
import {
  workshopSizeChartListSchema,
  workshopSizeChartSchema,
  type WorkshopSizeChart,
  type WorkshopSizeChartItem,
} from "@tafsila/schemas";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";

/** Query keys of the feature; mutations invalidate `sizeChartKeys.all`. */
export const sizeChartKeys = {
  all: ["size-charts"] as const,
  list: ["size-charts", "list"] as const,
  detail: (id: string) => ["size-charts", id] as const,
};

/**
 * Loads the list of charts.
 *
 * @returns The query holding the items.
 */
export function useSizeCharts(): UseQueryResult<WorkshopSizeChartItem[]> {
  return useQuery({
    queryKey: sizeChartKeys.list,
    queryFn: async ({ signal }) =>
      (await apiRequest("/size-charts", { schema: workshopSizeChartListSchema, signal })).items,
  });
}

/**
 * Loads one chart with its measurements.
 *
 * @param id - Chart id; an empty id loads nothing.
 * @returns The query holding the chart.
 */
export function useSizeChart(id: string): UseQueryResult<WorkshopSizeChart> {
  return useQuery({
    queryKey: sizeChartKeys.detail(id),
    queryFn: ({ signal }) => apiRequest(`/size-charts/${id}`, { schema: workshopSizeChartSchema, signal }),
    enabled: id !== "",
  });
}

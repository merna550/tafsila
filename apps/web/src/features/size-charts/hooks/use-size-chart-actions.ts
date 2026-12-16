"use client";
/** Hook with the actions of one chart (save a cell, grade, delete, create); each toasts on success and routes failures to the shared error handler. */
import type {
  CreateSizeChartInput,
  GradeSizeChartInput,
  WorkshopSizeChart,
  WorkshopSizeChartResult,
} from "@tafsila/schemas";
import { useToast } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { ApiError, type ApiIssue } from "@/shared/api";
import { useApiErrorHandler } from "@/shared/error-display";
import {
  useCreateSizeChart,
  useDeleteSizeChart,
  useGradeSizeChart,
  useReplaceSizeChart,
} from "./use-size-chart-mutations";

/** What the screen needs. */
export interface SizeChartActions {
  /** Saves the sizes of the chart; resolves with the rule messages when refused, or null when saved. */
  readonly saveSizes: (sizes: WorkshopSizeChart["sizes"]) => Promise<readonly ApiIssue[] | null>;
  /** Grades from the base size; resolves true when done. */
  readonly grade: (steps: GradeSizeChartInput["steps"]) => Promise<boolean>;
  /** Deletes the chart; resolves true when done. */
  readonly remove: () => Promise<boolean>;
  /** Creates a chart; resolves with it, or null when it failed. */
  readonly create: (input: CreateSizeChartInput) => Promise<WorkshopSizeChartResult | null>;
  /** True while any of them runs. */
  readonly pending: boolean;
}

/**
 * Prepares the actions for the chart on screen.
 *
 * @param chart - The chart on screen (its id and the fields a save repeats).
 * @returns The actions and the pending flag.
 */
export function useSizeChartActions(chart: WorkshopSizeChart | undefined): SizeChartActions {
  const t = useTranslations("sizeCharts.toast");
  const { showToast } = useToast();
  const handleError = useApiErrorHandler();
  const id = chart?.id ?? "";
  const replace = useReplaceSizeChart(id);
  const grade = useGradeSizeChart(id);
  const del = useDeleteSizeChart(id);
  const create = useCreateSizeChart();
  /**
   * Runs one call; a failure is reported and becomes `fallback`.
   *
   * @param run - The call.
   * @param done - Success message, or "" for none.
   * @param fallback - What to return when it fails.
   * @returns The result or the fallback.
   */
  async function attempt<T, F>(run: () => Promise<T>, done: string, fallback: F): Promise<T | F> {
    try {
      const result = await run();
      if (done !== "") showToast({ title: done, tone: "success" });
      return result;
    } catch (error) {
      handleError(error, "action");
      return fallback;
    }
  }
  return {
    saveSizes: async (sizes) => {
      if (!chart) return null;
      try {
        await replace.mutateAsync({
          name: chart.name,
          labelling: chart.labelling,
          baseSize: chart.baseSize,
          sizeOrder: chart.sizeOrder,
          sizes,
        });
        return null;
      } catch (error) {
        if (error instanceof ApiError && error.issues.length > 0) return error.issues;
        handleError(error, "action");
        return [];
      }
    },
    grade: async (steps) => (await attempt(() => grade.mutateAsync(steps), t("graded"), null)) !== null,
    remove: async () => (await attempt(() => del.mutateAsync(), t("deleted"), false)) !== false,
    create: (input) => attempt(() => create.mutateAsync(input), t("created"), null),
    pending: replace.isPending || grade.isPending || del.isPending || create.isPending,
  };
}

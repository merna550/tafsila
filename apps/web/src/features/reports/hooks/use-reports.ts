"use client";
/** Hooks that read reports: a preview, the previous reports, one issued report and the day of the first order. */
import {
  issuedReportSchema,
  orderPageSchema,
  previewReportResponseSchema,
  reportPageSchema,
  type IssuedReport,
  type PreviewReportInput,
  type ReportData,
  type ReportListItem,
} from "@tafsila/schemas";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";
import { reportKeys } from "./query-keys";

/** Length of a `YYYY-MM-DD` day. */
const DAY_LENGTH = 10;

/**
 * Loads what a report would show now; nothing is stored and no number is taken.
 *
 * @param input - The body to preview, or null before "preview" is pressed.
 * @returns The query; its data is the report.
 */
export function useReportPreview(input: PreviewReportInput | null): UseQueryResult<ReportData> {
  return useQuery({
    queryKey: reportKeys.preview(input as PreviewReportInput),
    enabled: input !== null,
    retry: false,
    queryFn: async ({ signal }) =>
      (
        await apiRequest("/reports/preview", {
          method: "POST",
          body: input,
          schema: previewReportResponseSchema,
          signal,
        })
      ).report,
  });
}

/**
 * Loads the previous reports, newest first.
 *
 * @param limit - How many rows to ask for.
 * @returns The query; its data is the rows.
 */
export function useReportsList(limit: number): UseQueryResult<ReportListItem[]> {
  return useQuery({
    queryKey: reportKeys.list(limit),
    queryFn: async ({ signal }) =>
      (await apiRequest("/reports", { schema: reportPageSchema, signal, query: { limit } })).items,
  });
}

/**
 * Loads one issued report: its fixed number and period with the data of today.
 *
 * @param id - Report id.
 * @returns The query.
 */
export function useReport(id: string): UseQueryResult<IssuedReport> {
  return useQuery({
    queryKey: reportKeys.detail(id),
    queryFn: ({ signal }) => apiRequest(`/reports/${id}`, { schema: issuedReportSchema, signal }),
  });
}

/**
 * Finds the day of the oldest order of a client, or of the workshop: the list is newest first, so the oldest is the last row.
 *
 * @param clientId - Client id, or empty for every order.
 * @returns The query; its data is `YYYY-MM-DD`, or null when there is no order.
 */
export function useFirstOrderDay(clientId: string): UseQueryResult<string | null> {
  return useQuery({
    queryKey: reportKeys.firstOrder(clientId),
    queryFn: async ({ signal }) => {
      const query = { limit: 1, clientId: clientId || undefined };
      const head = await apiRequest("/orders", { schema: orderPageSchema, signal, query });
      if (head.total === 0) return null;
      const last = await apiRequest("/orders", {
        schema: orderPageSchema,
        signal,
        query: { ...query, offset: head.total - 1 },
      });
      return last.items[0]?.createdAt.slice(0, DAY_LENGTH) ?? null;
    },
  });
}

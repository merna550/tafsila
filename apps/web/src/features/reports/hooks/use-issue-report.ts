"use client";
/** Hook that issues a report: it takes the next number and adds the report to the previous reports. */
import { issuedReportSchema, type CreateReportInput, type IssuedReport } from "@tafsila/schemas";
import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";
import { reportKeys } from "./query-keys";

/**
 * Issues a report; the list of previous reports is refreshed when it succeeds.
 *
 * @returns The mutation; its result is the issued report with its number.
 */
export function useIssueReport(): UseMutationResult<IssuedReport, Error, CreateReportInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateReportInput) =>
      apiRequest("/reports", { method: "POST", body: input, schema: issuedReportSchema }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: reportKeys.all }),
  });
}

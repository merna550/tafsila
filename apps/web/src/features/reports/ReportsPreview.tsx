"use client";
/** The preview under the form: the report sheet with today's data (no number yet), or the loading, error and forbidden states. */
import type { ReportData } from "@tafsila/schemas";
import { useEffect, type ReactElement } from "react";
import { DataState } from "@/shared/data-state";
import { toApiError } from "@/shared/error-display";
import { ReportSheet } from "./components/ReportSheet";

/** Props for {@link ReportsPreview}. */
interface ReportsPreviewProps {
  /** The report, once loaded. */
  readonly report: ReportData | undefined;
  /** True while it loads. */
  readonly isPending: boolean;
  /** The load error, if any. */
  readonly error: unknown;
  /** Loads again after an error. */
  readonly onRetry: () => void;
  /** False until "preview" is pressed (nothing is drawn then). */
  readonly requested: boolean;
  /** Called when the API refused the report for a missing permission, so the screen can hide the other money reports. */
  readonly onForbidden: () => void;
}

/**
 * Draws the preview when one was asked for.
 *
 * @param props - The query, whether it was asked for and the forbidden handler.
 * @returns The preview, or nothing.
 */
export function ReportsPreview({ report, isPending, error, onRetry, requested, onForbidden }: Readonly<ReportsPreviewProps>): ReactElement | null {
  const failure = error;
  useEffect(() => {
    if (failure && toApiError(failure).kind === "forbidden") onForbidden();
  }, [failure, onForbidden]);
  if (!requested) return null;
  return (
    <DataState isPending={isPending} error={failure} isEmpty={false} onRetry={onRetry}>
      {report ? <ReportSheet report={report} number={null} issuedOn={null} /> : null}
    </DataState>
  );
}

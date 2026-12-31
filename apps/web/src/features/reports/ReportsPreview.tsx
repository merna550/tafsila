"use client";
/** The preview beside the form: the report sheet with today's data (no number yet) as soon as the form is valid, an empty page before, or the loading, error and forbidden states. */
import type { ReportData } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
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
  /** False while the form is not valid (an empty page with a hint is drawn then). */
  readonly requested: boolean;
  /** Called when the API refused the report for a missing permission, so the screen can hide the other money reports. */
  readonly onForbidden: () => void;
}

/**
 * Draws the preview, or the empty page while the form is not valid.
 *
 * @param props - The query, whether it was asked for and the forbidden handler.
 * @returns The preview.
 */
export function ReportsPreview({ report, isPending, error, onRetry, requested, onForbidden }: Readonly<ReportsPreviewProps>): ReactElement {
  const failure = error;
  useEffect(() => {
    if (failure && toApiError(failure).kind === "forbidden") onForbidden();
  }, [failure, onForbidden]);
  const t = useTranslations("reports");
  if (!requested) {
    return (
      <div
        className="flex min-h-96 w-full max-w-4xl items-center justify-center rounded-sm bg-surface p-8 text-center text-base text-muted shadow-card"
        data-testid="report-placeholder"
      >
        {t("previewEmpty")}
      </div>
    );
  }
  return (
    <div className="w-full max-w-4xl overflow-x-auto [&>article]:min-h-96 [&>article]:border-transparent">
      <DataState isPending={isPending} error={failure} isEmpty={false} onRetry={onRetry}>
        {report ? <ReportSheet report={report} number={null} issuedOn={null} /> : null}
      </DataState>
    </div>
  );
}

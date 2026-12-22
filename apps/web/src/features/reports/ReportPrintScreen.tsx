"use client";
/** The print page of an issued report: an A4 sheet without the app frame. "Save as PDF" is the browser's print dialog (ADR-281); `?auto=1` opens it as soon as the report is drawn. */
import { Button } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, type ReactElement } from "react";
import { DataState } from "@/shared/data-state";
import { Link } from "@/shared/i18n";
import { ReportSheet } from "./components/ReportSheet";
import { useReport } from "./hooks/use-reports";
import "./report-print.css";

/** Props for {@link ReportPrintScreen}. */
export interface ReportPrintScreenProps {
  /** Id of the issued report. */
  readonly id: string;
}

/** Length of a `YYYY-MM-DD` day. */
const DAY_LENGTH = 10;

/**
 * Opens the print dialog once when the page was opened to print.
 *
 * @param ready - True once the sheet is on the page.
 */
function useAutoPrint(ready: boolean): void {
  const auto = useSearchParams().get("auto") === "1";
  useEffect(() => {
    if (auto && ready) window.print();
  }, [auto, ready]);
}

/**
 * Loads the report and draws the toolbar (never printed) and the sheet.
 *
 * @param props - The report id.
 * @returns The page.
 */
export function ReportPrintScreen({ id }: Readonly<ReportPrintScreenProps>): ReactElement {
  const t = useTranslations("reports.print");
  const report = useReport(id);
  useAutoPrint(report.data !== undefined);
  return (
    <div data-brand="workshop" className="min-h-screen bg-background p-4 print:bg-transparent print:p-0">
      <div className="report-page mx-auto flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
          <Link href="/reports" className="text-base font-semibold text-primary">
            {t("back")}
          </Link>
          <Button onClick={() => window.print()} disabled={report.data === undefined} data-testid="print-now">
            {t("print")}
          </Button>
        </div>
        <DataState isPending={report.isPending} error={report.error} isEmpty={false} onRetry={() => void report.refetch()}>
          {report.data ? (
            <ReportSheet
              report={report.data.report}
              number={report.data.number}
              issuedOn={report.data.createdAt.slice(0, DAY_LENGTH)}
            />
          ) : null}
        </DataState>
      </div>
    </div>
  );
}

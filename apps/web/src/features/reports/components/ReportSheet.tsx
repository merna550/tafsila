/** The A4 sheet of a report: workshop header, title with period and number, the body of its kind and the footer line. The preview and the print page both draw this component, so they cannot differ. */
import type { ReportData } from "@tafsila/schemas";
import { Logo } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { formatCairoDayYear, type DateLocale } from "@/shared/format";
import { IncomeSheet } from "./IncomeSheet";
import { MeasurementCardSheet } from "./MeasurementCardSheet";
import { StatementTables } from "./StatementTables";

/** Props for {@link ReportSheet}. */
export interface ReportSheetProps {
  /** The report data. */
  readonly report: ReportData;
  /** The number it was issued under, or null for a preview (which takes no number). */
  readonly number: string | null;
  /** The day it was issued (`YYYY-MM-DD`), or null for a preview. */
  readonly issuedOn: string | null;
}

/**
 * The body of the report's kind.
 *
 * @param props - The report.
 * @param props.report - The report.
 * @returns The body.
 */
function Body({ report }: Readonly<{ report: ReportData }>): ReactElement {
  if (report.kind === "client_statement") return <StatementTables report={report} />;
  if (report.kind === "measurement_card") return <MeasurementCardSheet report={report} />;
  return <IncomeSheet report={report} />;
}

/**
 * Renders the sheet.
 *
 * @param props - The report, its number and the day it was issued.
 * @returns The sheet.
 */
export function ReportSheet({ report, number, issuedOn }: Readonly<ReportSheetProps>): ReactElement {
  const t = useTranslations("reports");
  const locale = useLocale() as DateLocale;
  const { header } = report;
  const contact = [header.area, header.phone].filter(Boolean);
  return (
    <article
      className="report-sheet flex flex-col gap-6 rounded-lg border border-line bg-surface p-4 sm:p-8 text-text shadow-card"
      data-testid="report-sheet"
      data-kind={report.kind}
    >
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-text pb-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-bold text-text sm:text-2xl" data-testid="report-title">
            {t(`kinds.${report.kind}.title`)}
          </h2>
          <p className="text-sm text-muted">
            {formatCairoDayYear(report.from, locale)} – {formatCairoDayYear(report.to, locale)}
          </p>
          {number ? (
            <p className="text-sm text-muted" data-testid="report-number">
              {t("sheet.number", { number })}
            </p>
          ) : (
            <p className="text-sm text-muted">{t("sheet.preview")}</p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <div className="flex flex-col gap-0.5 text-end">
            <strong className="text-xl text-text">{header.name}</strong>
            {contact.length > 0 ? (
              <span className="text-xs text-muted">
                {contact.map((part, index) => (
                  <span key={part}>
                    {index > 0 ? <span aria-hidden="true"> · </span> : null}
                    <bdi dir="auto">{part}</bdi>
                  </span>
                ))}
              </span>
            ) : null}
          </div>
          <Logo className="size-11" />
        </div>
      </header>
      <Body report={report} />
      <footer className="mt-auto flex flex-wrap items-end justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
        <span>{t("sheet.thanks")}</span>
        <span data-testid="report-issued-line">
          {issuedOn
            ? t("sheet.issued", { date: formatCairoDayYear(issuedOn, locale) })
            : t("sheet.issuedPreview")}
        </span>
      </footer>
    </article>
  );
}

/** The body of the workshop income report: what was collected, split by method and by month. */
import type { WorkshopIncome } from "@tafsila/schemas";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useMoney } from "@/entities/order";
import { formatMonthYear, type DateLocale } from "@/shared/format";
import { SheetTable } from "./SheetTable";

/**
 * Renders the income report; a part the include options switched off is not drawn.
 *
 * @param props - The income data.
 * @param props.report - The income data.
 * @returns The report body.
 */
export function IncomeSheet({ report }: Readonly<{ report: WorkshopIncome }>): ReactElement {
  const t = useTranslations("reports.sheet.income");
  const tMethod = useTranslations("orders.paymentDialog.methods");
  const locale = useLocale() as DateLocale;
  const money = useMoney();
  return (
    <>
      {report.totals ? (
        <div className="flex gap-2" data-testid="report-income-totals">
          <div className="flex min-w-32 flex-col gap-1 rounded-md border-2 border-text p-3">
            <span className="text-xs text-muted">{t("collected")}</span>
            <strong className="text-base text-text" data-total="collected">
              {money(report.totals.collectedPiastres)}
            </strong>
          </div>
          <div className="flex min-w-32 flex-col gap-1 rounded-md border border-line p-3">
            <span className="text-xs text-muted">{t("count")}</span>
            <strong className="text-base text-text">{report.totals.paymentCount}</strong>
          </div>
        </div>
      ) : null}
      {report.byMethod === null ? null : (
        <SheetTable
          testId="report-by-method"
          title={t("byMethod")}
          columns={[
            { id: "method", header: t("method"), cell: (row) => tMethod(row.method) },
            { id: "percent", header: t("percent"), numeric: true, cell: (row) => `${String(row.percent)}%` },
            { id: "amount", header: t("amount"), numeric: true, cell: (row) => money(row.amountPiastres) },
          ]}
          rows={report.byMethod}
          getRowKey={(row) => row.method}
        />
      )}
      {report.byMonth === null ? null : (
        <SheetTable
          testId="report-by-month"
          title={t("byMonth")}
          columns={[
            {
              id: "month",
              header: t("month"),
              cell: (row) => formatMonthYear(new Date(`${row.month}-01T12:00:00Z`), locale),
            },
            { id: "amount", header: t("amount"), numeric: true, cell: (row) => money(row.amountPiastres) },
          ]}
          rows={report.byMonth}
          getRowKey={(row) => row.month}
        />
      )}
    </>
  );
}

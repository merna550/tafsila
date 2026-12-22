/** The body of a client statement: the client box with the totals, then the orders table and the payments table. */
import type { ClientStatement, StatementOrder, StatementPayment } from "@tafsila/schemas";
import type { TableColumn } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import { useMoney } from "@/entities/order";
import { formatCairoDayYear, type DateLocale } from "@/shared/format";
import { SheetTable } from "./SheetTable";

/** The label and the figure of one total box. */
interface TotalBox {
  /** Box key, also its test id. */
  readonly key: "price" | "paid" | "remaining";
  /** Amount in piastres. */
  readonly piastres: number;
}

/**
 * The client name and phone with the total, paid and remaining boxes (remaining is outlined).
 *
 * @param props - The statement.
 * @param props.report - The statement.
 * @returns The box.
 */
function ClientBox({ report }: Readonly<{ report: ClientStatement }>): ReactElement {
  const t = useTranslations("reports.sheet");
  const money = useMoney();
  const totals = report.totals;
  const boxes: TotalBox[] = totals
    ? [
        { key: "price", piastres: totals.pricePiastres },
        { key: "paid", piastres: totals.paidPiastres },
        { key: "remaining", piastres: totals.remainingPiastres },
      ]
    : [];
  return (
    <div className="flex flex-wrap items-end justify-between gap-4" data-testid="report-client">
      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted">{t("client")}</span>
        <strong className="text-xl text-text">{report.client.name}</strong>
        {report.client.phone ? (
          <bdi dir="ltr" className="text-sm text-muted">
            {report.client.phone}
          </bdi>
        ) : null}
      </div>
      <div className="flex gap-2">
        {boxes.map((box) => (
          <div
            key={box.key}
            data-total={box.key}
            className={`flex min-w-24 flex-col gap-1 rounded-md border p-3 ${
              box.key === "remaining" ? "border-2 border-text" : "border-line"
            }`}
          >
            <span className="text-xs text-muted">{t(`totals.${box.key}`)}</span>
            <strong className="text-base text-text">{money(box.piastres)}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Builds the columns of the orders table.
 *
 * @returns The columns.
 */
function useOrderColumns(): TableColumn<StatementOrder>[] {
  const t = useTranslations("reports.sheet.orders");
  const tStage = useTranslations("orders.stages");
  const locale = useLocale() as DateLocale;
  const money = useMoney();
  return [
    { id: "date", header: t("date"), cell: (row) => formatCairoDayYear(row.createdOn, locale) },
    { id: "title", header: t("piece"), cell: (row) => `${row.title} (#${String(row.number)})` },
    { id: "stage", header: t("stage"), cell: (row) => tStage(row.stage) },
    { id: "price", header: t("price"), numeric: true, cell: (row) => money(row.pricePiastres) },
    { id: "remaining", header: t("remaining"), numeric: true, cell: (row) => money(row.remainingPiastres) },
  ];
}

/**
 * Builds the columns of the payments table; the note shows under the order when the statement includes notes.
 *
 * @returns The columns.
 */
function usePaymentColumns(): TableColumn<StatementPayment>[] {
  const t = useTranslations("reports.sheet.payments");
  const tMethod = useTranslations("orders.paymentDialog.methods");
  const locale = useLocale() as DateLocale;
  const money = useMoney();
  return [
    { id: "date", header: t("date"), cell: (row) => formatCairoDayYear(row.paidOn, locale) },
    {
      id: "order",
      header: t("order"),
      cell: (row) => (
        <>
          {t("orderNumber", { number: String(row.orderNumber) })}
          {row.note ? <span className="block text-xs text-muted">{row.note}</span> : null}
        </>
      ),
    },
    { id: "method", header: t("method"), cell: (row) => tMethod(row.method) },
    { id: "amount", header: t("amount"), numeric: true, cell: (row) => money(row.amountPiastres) },
  ];
}

/** Props for {@link Section}. */
interface SectionProps<Row> {
  /** Test id. */
  readonly testId: string;
  /** Heading. */
  readonly title: string;
  /** Note when there are no rows. */
  readonly empty: string;
  /** Columns. */
  readonly columns: readonly TableColumn<Row>[];
  /** Rows, or null when the part is switched off. */
  readonly rows: readonly Row[] | null;
  /** Row key. */
  readonly getRowKey: (row: Row) => string;
}

/**
 * One table of the statement: nothing when switched off, a note when empty.
 *
 * @param props - Heading, columns and rows.
 * @returns The table, the note or nothing.
 */
function Section<Row>({ rows, empty, ...table }: Readonly<SectionProps<Row>>): ReactElement | null {
  if (rows === null) return null;
  if (rows.length === 0) return <p className="text-sm text-muted">{empty}</p>;
  return <SheetTable {...table} rows={rows} />;
}

/**
 * Renders a client statement; a part the include options switched off is not drawn.
 *
 * @param props - The statement.
 * @param props.report - The statement.
 * @returns The statement body.
 */
export function StatementTables({ report }: Readonly<{ report: ClientStatement }>): ReactElement {
  const t = useTranslations("reports.sheet");
  const orderColumns = useOrderColumns();
  const paymentColumns = usePaymentColumns();
  return (
    <>
      <ClientBox report={report} />
      <Section
        testId="report-orders"
        title={t("orders.title")}
        empty={t("orders.empty")}
        columns={orderColumns}
        rows={report.orders}
        getRowKey={(row) => row.id}
      />
      <Section
        testId="report-payments"
        title={t("payments.title")}
        empty={t("payments.empty")}
        columns={paymentColumns}
        rows={report.payments}
        getRowKey={(row) => row.id}
      />
    </>
  );
}

/** The movements of the period as a table: date, client, order, method, amount and a status pill. */
import type { PaymentListItem, PaymentStatus } from "@tafsila/schemas";
import { Badge, Table, type BadgeTone, type TableColumn } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { useMoney } from "@/entities/order";
import { useTableDensity } from "@/shared/data-table";
import { formatCairoDay, type DateLocale } from "@/shared/format";
import { Link } from "@/shared/i18n";

/** Props for {@link MovementsTable}. */
interface MovementsTableProps {
  /** The payments to show, newest first. */
  readonly items: readonly PaymentListItem[];
  /** Search and filters, inside the card above the header band. */
  readonly toolbar?: ReactNode;
  /** Shown in the card instead of the rows when none match. */
  readonly empty?: ReactNode;
  /** Pager under the table. */
  readonly footer: ReactNode;
}

/** The badge tone of each status: a deposit is information, a partial payment waits, a full one is done. */
const STATUS_TONE: Readonly<Record<PaymentStatus, BadgeTone>> = {
  deposit: "info",
  partial: "warning",
  full: "success",
};

/**
 * Builds the columns.
 *
 * @returns The columns.
 */
function useColumns(): TableColumn<PaymentListItem>[] {
  const t = useTranslations("payments.table");
  const tStatus = useTranslations("payments.status");
  const tMethod = useTranslations("orders.paymentDialog.methods");
  const locale = useLocale() as DateLocale;
  const money = useMoney();
  return [
    { id: "date", header: t("date"), cell: (row) => formatCairoDay(row.paidOn, locale) },
    {
      id: "client",
      header: t("client"),
      rowHeader: true,
      card: "title",
      cell: (row) => <strong className="text-text">{row.client.name}</strong>,
    },
    {
      id: "order",
      header: t("order"),
      cell: (row) => (
        <Link href={`/orders/${row.orderId}`} className="text-primary underline">
          {t("orderValue", { number: row.orderNumber, title: row.orderTitle })}
        </Link>
      ),
    },
    { id: "method", header: t("method"), cell: (row) => tMethod(row.method) },
    {
      id: "amount",
      header: t("amount"),
      numeric: true,
      cell: (row) => <strong className="whitespace-nowrap text-text">{money(row.amountPiastres)}</strong>,
    },
    {
      id: "status",
      header: t("status"),
      card: "badge",
      cell: (row) => <Badge tone={STATUS_TONE[row.status]}>{tStatus(row.status)}</Badge>,
    },
  ];
}

/**
 * Renders the movements table (cards on a narrow container).
 *
 * @param props - The rows and the pager.
 * @returns The table.
 */
export function MovementsTable({
  items,
  toolbar,
  empty,
  footer,
}: Readonly<MovementsTableProps>): ReactElement {
  const t = useTranslations("payments.table");
  const columns = useColumns();
  const [density] = useTableDensity();
  return (
    <Table
      caption={t("captionMovements")}
      columns={columns}
      rows={items}
      getRowKey={(row) => row.id}
      narrow="cards"
      density={density}
      toolbar={toolbar}
      empty={empty}
      footer={footer}
    />
  );
}

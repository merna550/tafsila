/** The rows of the import dialog as the shared table with row selection; rows that cannot be added are greyed with the reason and cannot be selected. */
import { Table, type TableColumn, type TableSelection } from "@tafsila/ui";
import { formatEgyptianMobile } from "@tafsila/utils";
import { useTranslations } from "next-intl";
import { useMemo, type ReactElement } from "react";
import type { ImportLine } from "../model/client-import";

/** Props for {@link ImportRowList}. */
interface ImportRowListProps {
  /** Lines to show (already filtered by the search). */
  readonly lines: readonly ImportLine[];
  /** Positions of the selected lines. */
  readonly selected: ReadonlySet<number>;
  /** Replaces the selection. */
  readonly onSelect: (next: ReadonlySet<number>) => void;
}

/**
 * Builds the columns: name, phone (always left to right) and the status of a row that cannot be added.
 *
 * @returns The columns.
 */
function useColumns(): TableColumn<ImportLine>[] {
  const t = useTranslations("clients.import");
  return [
    {
      id: "name",
      header: t("table.name"),
      rowHeader: true,
      card: "title",
      cell: (line) => <span className="font-semibold">{line.row.name}</span>,
    },
    {
      id: "phone",
      header: t("table.phone"),
      cell: (line) => <bdi dir="ltr">{line.phone ? formatEgyptianMobile(line.phone) : line.row.phone}</bdi>,
    },
    {
      id: "status",
      header: t("table.status"),
      card: "badge",
      cell: (line) =>
        line.status === "new" ? null : <span className="text-muted">{t(`status.${line.status}`)}</span>,
    },
  ];
}

/**
 * Renders the rows as a table; only new rows can be selected, "select all" skips the greyed ones.
 *
 * @param props - Lines, selection and the change handler.
 * @returns The table.
 */
export function ImportRowList({ lines, selected, onSelect }: Readonly<ImportRowListProps>): ReactElement {
  const t = useTranslations("clients.import");
  const columns = useColumns();
  const selection = useMemo<TableSelection<ImportLine>>(
    () => ({
      selected: new Set([...selected].map(String)),
      onChange: (next) => onSelect(new Set([...next].map(Number))),
      isDisabled: (line) => line.status !== "new",
      labels: {
        selectAll: t("table.selectAll"),
        selectRow: (line) => t("table.selectRow", { name: line.row.name }),
        selectedCount: (count) => t("table.selectedCount", { count }),
        clear: t("table.clear"),
      },
    }),
    [onSelect, selected, t],
  );
  return (
    <div className="max-h-72 overflow-y-auto">
      <Table
        columns={columns}
        rows={lines}
        getRowKey={(line) => String(line.index)}
        caption={t("table.caption")}
        look="plain"
        narrow="cards"
        selection={selection}
      />
    </div>
  );
}

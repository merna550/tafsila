/** The users table: name with a LTR e-mail, phone with badge, sign-up date, client count and last sign-in. */
import { Button, EmptyState, Table, TablePagination } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { TableEmptyCard, usePaginationLabels, useTableDensity } from "@/shared/data-table";
import type { AdminUserRowView } from "../model/user-view";
import { ADMIN_USERS_PAGE_SIZE } from "../model/page-size";
import { useAdminUserColumns } from "./use-admin-user-columns";

/** Props for {@link AdminUsersTable}. */
interface AdminUsersTableProps {
  /** Search and filter, inside the card above the header band. */
  readonly toolbar?: ReactNode;
  /** Rows to show. */
  readonly rows: readonly AdminUserRowView[];
  /** True when a search or filter is active, for the "no results" text. */
  readonly filtered: boolean;
  /** Current 1-based page. */
  readonly page: number;
  /** Users over all pages. */
  readonly total: number;
  /** Called with the page to show. */
  readonly onPageChange: (page: number) => void;
  /** Clears the search and the filter. */
  readonly onClear: () => void;
}

/**
 * Renders the table with a numbered pager, or the "no results" state.
 *
 * @param props - Rows and paging controls.
 * @returns The table.
 */
export function AdminUsersTable(props: Readonly<AdminUsersTableProps>): ReactElement {
  const { toolbar, rows, filtered, page, total, onPageChange, onClear } = props;
  const t = useTranslations("admin.users");
  const columns = useAdminUserColumns();
  const labels = usePaginationLabels();
  const [density] = useTableDensity();
  if (rows.length === 0) {
    return (
      <TableEmptyCard toolbar={toolbar}>
        <EmptyState
          title={t("noResults.title")}
          description={t("noResults.description")}
          action={
            filtered ? (
              <Button variant="secondary" onClick={onClear}>
                {t("noResults.clear")}
              </Button>
            ) : undefined
          }
        />
      </TableEmptyCard>
    );
  }
  return (
    <Table
      caption={t("title")}
      columns={columns}
      rows={rows}
      getRowKey={(row) => row.id}
      narrow="cards"
      toolbar={toolbar}
      density={density}
      footer={
        <TablePagination
          page={page}
          pageSize={ADMIN_USERS_PAGE_SIZE}
          total={total}
          onPageChange={onPageChange}
          labels={labels}
        />
      }
    />
  );
}

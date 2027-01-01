/** The loaded clients as a table with a pager, or the empty state of a search or of a filter. */
import { Button, EmptyState, TablePagination } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { TableEmptyCard, usePaginationLabels } from "@/shared/data-table";
import { CLIENTS_PAGE_SIZE } from "../model/page-size";
import type { ClientRowView } from "../model/client-view";
import type { ClientsChip } from "../model/client-filter";
import { ClientsTable } from "./ClientsTable";

/** Props for {@link ClientsList}. */
interface ClientsListProps {
  /** Rows to show. */
  readonly rows: readonly ClientRowView[];
  /** Search and filters; they stay above the list, also when nobody matches. */
  readonly toolbar?: ReactNode;
  /** The current search, used by the "no results" text. */
  readonly query: string;
  /** The chosen filter chip; each has its own empty state. */
  readonly filter: ClientsChip;
  /** Current 1-based page. */
  readonly page: number;
  /** Clients over all pages. */
  readonly total: number;
  /** Called with the page to show. */
  readonly onPageChange: (page: number) => void;
  /** Clears the search and the filter. */
  readonly onClearSearch: () => void;
}

/**
 * Renders the rows, or "no results" with a clear action when a search or a filter found nobody.
 *
 * @param props - Rows, toolbar, search and paging controls.
 * @returns The list.
 */
export function ClientsList(props: Readonly<ClientsListProps>): ReactElement {
  const { rows, toolbar, query, filter, page, total, onPageChange, onClearSearch } = props;
  const t = useTranslations("clients");
  const labels = usePaginationLabels();
  if (rows.length === 0) {
    const byFilter = query === "" && filter !== "all";
    return (
      <TableEmptyCard toolbar={toolbar}>
        <EmptyState
          title={byFilter ? t(`filterEmpty.${filter}.title`) : t("noResults.title")}
          description={
            byFilter ? t(`filterEmpty.${filter}.description`) : t("noResults.description", { q: query })
          }
          action={
            <Button variant="secondary" onClick={onClearSearch}>
              {byFilter ? t("filters.reset") : t("search.clear")}
            </Button>
          }
        />
      </TableEmptyCard>
    );
  }
  return (
    <ClientsTable
      rows={rows}
      toolbar={toolbar}
      footer={
        <TablePagination
          page={page}
          pageSize={CLIENTS_PAGE_SIZE}
          total={total}
          onPageChange={onPageChange}
          labels={labels}
        />
      }
    />
  );
}

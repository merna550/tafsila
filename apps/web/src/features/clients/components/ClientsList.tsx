/** The loaded clients as a table with a "show more" button, or the empty state of a search or of a filter. */
import { Button, EmptyState } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { ClientRowView } from "../model/client-view";
import type { ClientsChip } from "../model/client-filter";
import { ClientsTable } from "./ClientsTable";

/** Props for {@link ClientsList}. */
interface ClientsListProps {
  /** Rows to show. */
  readonly rows: readonly ClientRowView[];
  /** The current search, used by the "no results" text. */
  readonly query: string;
  /** The chosen filter chip; each has its own empty state. */
  readonly filter: ClientsChip;
  /** True when more pages exist. */
  readonly hasMore: boolean;
  /** True while the next page loads. */
  readonly isLoadingMore: boolean;
  /** Loads the next page. */
  readonly onLoadMore: () => void;
  /** Clears the search and the filter. */
  readonly onClearSearch: () => void;
}

/**
 * Renders the rows, or "no results" with a clear action when a search or a filter found nobody.
 *
 * @param props - Rows, search and paging controls.
 * @returns The list.
 */
export function ClientsList(props: Readonly<ClientsListProps>): ReactElement {
  const { rows, query, filter, hasMore, isLoadingMore, onLoadMore, onClearSearch } = props;
  const t = useTranslations("clients");
  if (rows.length === 0) {
    const byFilter = query === "" && filter !== "all";
    return (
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
    );
  }
  return (
    <div className="flex flex-col items-center gap-6">
      <ClientsTable rows={rows} />
      {hasMore ? (
        <Button variant="secondary" onClick={onLoadMore} disabled={isLoadingMore}>
          {isLoadingMore ? t("loadingMore") : t("loadMore")}
        </Button>
      ) : null}
    </div>
  );
}

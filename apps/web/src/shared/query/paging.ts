/** Lists that load a page at a time by limit and offset: the paging a screen reads. */
import type { Page } from "@tafsila/schemas";
import type { InfiniteData, UseInfiniteQueryResult } from "@tanstack/react-query";

/** What a screen reads besides the rows. */
export interface Paging {
  /** Rows matching the filters, over all pages. */
  readonly total: number;
  /** True while the first page loads. */
  readonly isPending: boolean;
  /** The load error, if any. */
  readonly error: unknown;
  /** True when more pages exist. */
  readonly hasMore: boolean;
  /** True while a further page loads. */
  readonly isLoadingMore: boolean;
  /** Loads the next page. */
  readonly loadMore: () => void;
  /** Loads again after an error. */
  readonly refetch: () => void;
}

/**
 * Where the next page starts.
 *
 * @param last - The newest page.
 * @returns Its offset, or undefined after the last page.
 */
export function nextOffset(last: Page<unknown>): number | undefined {
  const next = last.offset + last.items.length;
  return next < last.total && last.items.length > 0 ? next : undefined;
}

/**
 * Reads an infinite query of pages.
 *
 * @param query - The query.
 * @returns The rows loaded so far, in order, and the paging.
 */
export function pagedRows<Row>(
  query: UseInfiniteQueryResult<InfiniteData<Page<Row>>>,
): Paging & { readonly rows: Row[] } {
  return {
    rows: query.data?.pages.flatMap((page) => page.items) ?? [],
    total: query.data?.pages[0]?.total ?? 0,
    isPending: query.isPending,
    error: query.error,
    hasMore: query.hasNextPage,
    isLoadingMore: query.isFetchingNextPage,
    loadMore: () => void query.fetchNextPage(),
    refetch: () => void query.refetch(),
  };
}

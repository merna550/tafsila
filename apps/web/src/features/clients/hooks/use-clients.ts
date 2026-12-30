"use client";
/** Hook that loads the signed-in user's clients: a name search and "load more" paging by limit and offset. */
import { clientPageSchema, type Client } from "@tafsila/schemas";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";
import { nextOffset, pagedRows, type Paging } from "@/shared/query";
import type { ClientsFilter } from "../model/client-filter";
import { CLIENTS_PAGE_SIZE } from "../model/page-size";
import { clientKeys } from "./query-keys";

/** What the list screen reads. */
export interface ClientsResult extends Paging {
  /** Clients loaded so far, in order. */
  readonly clients: Client[];
}

/**
 * Loads clients matching `q`, a page at a time; the previous list stays on screen while a new search loads.
 *
 * @param q - Name search; empty for everyone.
 * @param limit - Page size.
 * @param filter - Only clients with an open order, a balance or old measurements; leave out for everyone.
 * @returns The clients and the paging controls.
 */
export function useClients(
  q: string,
  limit: number = CLIENTS_PAGE_SIZE,
  filter?: ClientsFilter,
): ClientsResult {
  const query = useInfiniteQuery({
    queryKey: clientKeys.list(q, limit, filter),
    initialPageParam: 0,
    placeholderData: keepPreviousData,
    queryFn: ({ pageParam, signal }) =>
      apiRequest("/clients", {
        schema: clientPageSchema,
        signal,
        query: { q: q || undefined, filter, limit, offset: pageParam },
      }),
    getNextPageParam: nextOffset,
  });
  const { rows, ...paging } = pagedRows(query);
  return { clients: rows, ...paging };
}

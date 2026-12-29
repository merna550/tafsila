"use client";
/** Hook of the clients list: one numbered page at a time (the list screen has a pager, not "show more"). */
import { clientPageSchema, type Client } from "@tafsila/schemas";
import { pageRange } from "@tafsila/ui";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { apiRequest } from "@/shared/api";
import type { ClientsFilter } from "../model/client-filter";
import { CLIENTS_PAGE_SIZE } from "../model/page-size";
import { clientKeys } from "./query-keys";

/** What the list screen reads. */
export interface ClientsPageResult {
  /** Clients of the current page. */
  readonly clients: Client[];
  /** Clients matching the search, over all pages. */
  readonly total: number;
  /** The current 1-based page. */
  readonly page: number;
  /** Goes to a page. */
  readonly setPage: (page: number) => void;
  /** True while the first page loads. */
  readonly isPending: boolean;
  /** The load error, if any. */
  readonly error: unknown;
  /** Loads again after an error. */
  readonly refetch: () => void;
}

/** The page the user chose, with the search it was chosen for (a new search or filter starts on page 1). */
interface PageChoice {
  readonly scope: string;
  readonly page: number;
}

/**
 * Loads one page of the clients matching `q`; the previous page stays on screen while the next one loads.
 *
 * @param q - Name search; empty for everyone.
 * @param filter - Only clients with an open order, a balance or old measurements; leave out for everyone.
 * @returns The page of clients, the total and the page controls.
 */
export function useClientsPage(q: string, filter?: ClientsFilter): ClientsPageResult {
  const scope = `${q}|${filter ?? ""}`;
  const [choice, setChoice] = useState<PageChoice>({ scope, page: 1 });
  const page = choice.scope === scope ? choice.page : 1;
  const query = useQuery({
    queryKey: clientKeys.page(q, filter, page),
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      apiRequest("/clients", {
        schema: clientPageSchema,
        signal,
        query: {
          q: q || undefined,
          filter,
          limit: CLIENTS_PAGE_SIZE,
          offset: (page - 1) * CLIENTS_PAGE_SIZE,
        },
      }),
  });
  const total = query.data?.total ?? 0;
  const lastPage = pageRange(page, CLIENTS_PAGE_SIZE, total).page;
  useEffect(() => {
    // After a delete the page can be past the end; go back to the last one.
    if (query.data !== undefined && !query.isPlaceholderData && lastPage < page) {
      setChoice({ scope, page: lastPage });
    }
  }, [query.data, query.isPlaceholderData, lastPage, page, scope]);
  return {
    clients: query.data?.items ?? [],
    total,
    page,
    setPage: (next) => setChoice({ scope, page: next }),
    isPending: query.isPending,
    error: query.error,
    refetch: () => void query.refetch(),
  };
}

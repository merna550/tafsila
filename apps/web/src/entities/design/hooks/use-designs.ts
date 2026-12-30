"use client";
/** Hook that loads the signed-in user's designs: a title search, an optional client filter and "load more" paging. */
import { designPageSchema, type DesignListItem } from "@tafsila/schemas";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";
import { nextOffset, pagedRows, type Paging } from "@/shared/query";
import { designKeys } from "../design-keys";

/** Designs per page. */
export const DESIGNS_PAGE_SIZE = 20;

/** What decides which designs are listed. */
export interface DesignsParams {
  /** Title search; empty for all. */
  readonly q?: string;
  /** Only designs made for this client. */
  readonly clientId?: string;
  /** Page size. */
  readonly limit?: number;
}

/** What the screens read. */
export interface DesignsResult extends Paging {
  /** Designs loaded so far, in order. */
  readonly designs: DesignListItem[];
}

/**
 * Loads designs a page at a time; the previous list stays on screen while a new filter loads.
 *
 * @param params - Title search, client filter and page size.
 * @returns The designs and the paging controls.
 */
export function useDesigns(params: DesignsParams = {}): DesignsResult {
  const { q = "", clientId, limit = DESIGNS_PAGE_SIZE } = params;
  const query = useInfiniteQuery({
    queryKey: designKeys.list({ q, clientId: clientId ?? null, limit }),
    initialPageParam: 0,
    placeholderData: keepPreviousData,
    queryFn: ({ pageParam, signal }) =>
      apiRequest("/designs", {
        schema: designPageSchema,
        signal,
        query: { q: q || undefined, clientId, limit, offset: pageParam },
      }),
    getNextPageParam: nextOffset,
  });
  const { rows, ...paging } = pagedRows(query);
  return { designs: rows, ...paging };
}

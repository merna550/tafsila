"use client";
/** Hook that loads a design's versions, newest first, a page at a time. */
import { patternVersionPageSchema, type PatternVersionListItem } from "@tafsila/schemas";
import { useInfiniteQuery } from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";
import { nextOffset, pagedRows, type Paging } from "@/shared/query";
import { versionKeys } from "./query-keys";

/** Versions per page. */
export const VERSIONS_PAGE_SIZE = 20;

/** What the history screen reads. */
export interface VersionsResult extends Paging {
  /** Versions loaded so far, newest first. */
  readonly versions: PatternVersionListItem[];
}

/**
 * Loads the versions of a design.
 *
 * @param designId - Design id; "" waits (no request), for a screen whose design may not be chosen yet.
 * @returns The versions and the paging controls.
 */
export function useVersions(designId: string): VersionsResult {
  const query = useInfiniteQuery({
    queryKey: versionKeys.list(designId),
    initialPageParam: 0,
    enabled: designId !== "",
    queryFn: ({ pageParam, signal }) =>
      apiRequest(`/designs/${designId}/versions`, {
        schema: patternVersionPageSchema,
        signal,
        query: { limit: VERSIONS_PAGE_SIZE, offset: pageParam },
      }),
    getNextPageParam: nextOffset,
  });
  const { rows, ...paging } = pagedRows(query);
  return { versions: rows, ...paging };
}

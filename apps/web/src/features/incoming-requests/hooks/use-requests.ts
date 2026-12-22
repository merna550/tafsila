"use client";
/** Hooks that load the requests sent through the workshop's link: the new ones for the drawer, and their count for the banner and the sidebar badge (one query, one request). */
import { listRequestsResponseSchema, type ListRequestsResponse } from "@tafsila/schemas";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";

/** Query keys of the requests; mutations invalidate `requestKeys.all`. */
export const requestKeys = { all: ["requests"] as const, new: ["requests", "new"] as const };

/** The read URLs of the photos last five minutes, so the list is read again after four. */
const STALE_MS = 240_000;

/**
 * Loads the new requests, newest first, with their count.
 *
 * @returns The TanStack query of the page.
 */
export function useRequests(): UseQueryResult<ListRequestsResponse> {
  return useQuery({
    queryKey: requestKeys.new,
    queryFn: ({ signal }) =>
      apiRequest("/requests", { schema: listRequestsResponseSchema, signal, query: { status: "new" } }),
    staleTime: STALE_MS,
  });
}

/**
 * The number of new requests, zero while loading or when it failed (the badge and the banner stay hidden then).
 *
 * @returns The count.
 */
export function useNewRequestCount(): number {
  return useRequests().data?.newCount ?? 0;
}

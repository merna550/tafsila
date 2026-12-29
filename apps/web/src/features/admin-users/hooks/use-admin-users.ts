"use client";
/** Hook that loads the users list: search, verified filter and one numbered page at a time (limit and offset). */
import { adminUserPageSchema, type AdminUser } from "@tafsila/schemas";
import { pageRange } from "@tafsila/ui";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { apiRequest } from "@/shared/api";
import { ADMIN_USERS_PAGE_SIZE } from "../model/page-size";
import { verifiedParam, type VerifiedFilter } from "../model/verified-filter";
import { adminUserKeys } from "./query-keys";

/** What the list screen reads. */
export interface AdminUsersResult {
  /** Users of the current page, newest first. */
  readonly users: AdminUser[];
  /** Users matching, over all pages. */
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

/** The page the user chose, with the search and filter it was chosen for (a new search starts on page 1). */
interface PageChoice {
  readonly scope: string;
  readonly page: number;
}

/**
 * Loads one page of the users matching the search and the filter; the previous page stays while the next one loads.
 *
 * @param q - Search in name, e-mail and phone; empty for everyone.
 * @param filter - Verified filter.
 * @returns The page of users, the total and the page controls.
 */
export function useAdminUsers(q: string, filter: VerifiedFilter): AdminUsersResult {
  const scope = `${q}|${filter}`;
  const [choice, setChoice] = useState<PageChoice>({ scope, page: 1 });
  const page = choice.scope === scope ? choice.page : 1;
  const query = useQuery({
    queryKey: adminUserKeys.list(q, filter, page),
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      apiRequest("/admin/users", {
        schema: adminUserPageSchema,
        signal,
        query: {
          q: q || undefined,
          verified: verifiedParam(filter),
          limit: ADMIN_USERS_PAGE_SIZE,
          offset: (page - 1) * ADMIN_USERS_PAGE_SIZE,
        },
      }),
  });
  const total = query.data?.total ?? 0;
  const lastPage = pageRange(page, ADMIN_USERS_PAGE_SIZE, total).page;
  useEffect(() => {
    if (query.data !== undefined && !query.isPlaceholderData && lastPage < page) {
      setChoice({ scope, page: lastPage });
    }
  }, [query.data, query.isPlaceholderData, lastPage, page, scope]);
  return {
    users: query.data?.items ?? [],
    total,
    page,
    setPage: (next) => setChoice({ scope, page: next }),
    isPending: query.isPending,
    error: query.error,
    refetch: () => void query.refetch(),
  };
}

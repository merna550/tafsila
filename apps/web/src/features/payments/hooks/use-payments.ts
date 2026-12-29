"use client";
/** Hooks that read the payments page: the period summary, the movements and the balances per client. */
import {
  outstandingResponseSchema,
  paymentPageSchema,
  paymentSummarySchema,
  type OutstandingResponse,
  type PaymentListItem,
  type PaymentSummary,
} from "@tafsila/schemas";
import { pageRange } from "@tafsila/ui";
import { keepPreviousData, useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { apiRequest } from "@/shared/api";
import { MOVEMENTS_PAGE_SIZE } from "../model/page-size";
import type { DayRange } from "../model/period";
import { paymentKeys } from "./query-keys";

/**
 * Loads the numbers of the cards for a period.
 *
 * @param range - The period's days.
 * @returns The query.
 */
export function usePaymentSummary(range: DayRange): UseQueryResult<PaymentSummary> {
  return useQuery({
    queryKey: paymentKeys.summary(range),
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      apiRequest("/order-payments/summary", {
        schema: paymentSummarySchema,
        signal,
        query: { from: range.from, to: range.to },
      }),
  });
}

/** What the movements list reads: one page of rows and the controls to change it. */
export interface PaymentsPageResult {
  /** The rows of the current page, newest first. */
  readonly items: PaymentListItem[];
  /** Rows matching, over all pages. */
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

/** The page the user chose, with the period and search it was chosen for (a new period or search starts on page 1). */
interface PageChoice {
  readonly scope: string;
  readonly page: number;
}

/**
 * Loads one numbered page of the movements of a period, newest first; the previous page stays while the next one loads.
 *
 * @param range - The period's days.
 * @param q - Search in the client's name, the order title or number; empty for everything.
 * @returns The page of rows, the total and the page controls.
 */
export function usePaymentList(range: DayRange, q: string): PaymentsPageResult {
  const scope = `${range.from}|${range.to}|${q}`;
  const [choice, setChoice] = useState<PageChoice>({ scope, page: 1 });
  const page = choice.scope === scope ? choice.page : 1;
  const query = useQuery({
    queryKey: paymentKeys.list(range, q, page),
    placeholderData: keepPreviousData,
    queryFn: ({ signal }) =>
      apiRequest("/order-payments", {
        schema: paymentPageSchema,
        signal,
        query: {
          ...range,
          q: q || undefined,
          limit: MOVEMENTS_PAGE_SIZE,
          offset: (page - 1) * MOVEMENTS_PAGE_SIZE,
        },
      }),
  });
  const total = query.data?.total ?? 0;
  const lastPage = pageRange(page, MOVEMENTS_PAGE_SIZE, total).page;
  useEffect(() => {
    // After a void the page can be past the end; go back to the last one.
    if (query.data !== undefined && !query.isPlaceholderData && lastPage < page) {
      setChoice({ scope, page: lastPage });
    }
  }, [query.data, query.isPlaceholderData, lastPage, page, scope]);
  return {
    items: query.data?.items ?? [],
    total,
    page,
    setPage: (next) => setChoice({ scope, page: next }),
    isPending: query.isPending,
    error: query.error,
    refetch: () => void query.refetch(),
  };
}

/**
 * Loads what each client still owes, biggest first.
 *
 * @returns The query.
 */
export function useOutstanding(): UseQueryResult<OutstandingResponse> {
  return useQuery({
    queryKey: paymentKeys.outstanding(),
    queryFn: ({ signal }) =>
      apiRequest("/order-payments/outstanding", { schema: outstandingResponseSchema, signal }),
  });
}

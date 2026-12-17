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
import { keepPreviousData, useQuery, type UseQueryResult } from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";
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

/** One page of movements and how many there are in all. */
export interface PaymentRows {
  /** The rows, newest first. */
  readonly items: PaymentListItem[];
  /** Rows matching, before paging. */
  readonly total: number;
}

/**
 * Loads the movements of a period, newest first; the previous rows stay while a new search loads.
 *
 * @param range - The period's days.
 * @param q - Search in the client's name, the order title or number; empty for everything.
 * @param limit - How many rows to ask for.
 * @returns The query.
 */
export function usePaymentList(range: DayRange, q: string, limit: number): UseQueryResult<PaymentRows> {
  return useQuery({
    queryKey: paymentKeys.list(range, q, limit),
    placeholderData: keepPreviousData,
    queryFn: async ({ signal }) => {
      const page = await apiRequest("/order-payments", {
        schema: paymentPageSchema,
        signal,
        query: { ...range, q: q || undefined, limit },
      });
      return { items: page.items, total: page.total };
    },
  });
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

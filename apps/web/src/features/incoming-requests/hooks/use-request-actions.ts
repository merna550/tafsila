"use client";
/** Hooks that accept or decline a request; each refreshes what the answer changed (the requests, and after an accept the orders, clients and payments). */
import {
  acceptRequestResponseSchema,
  type AcceptRequestInput,
  type AcceptRequestResponse,
} from "@tafsila/schemas";
import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { z } from "zod";
import { ORDERS_KEY, PAYMENT_REPORTS_KEY } from "@/entities/order";
import { apiRequest } from "@/shared/api";
import { clientKeys } from "@/features/clients";
import { requestKeys } from "./use-requests";

/** The request to act on and, for an accept, the owner's decision. */
export interface AcceptVariables {
  /** Request id. */
  readonly id: string;
  /** Price, deposit and due date. */
  readonly input: AcceptRequestInput;
}

/**
 * Accepts a request: the answer names the new order.
 *
 * @returns The mutation.
 */
export function useAcceptRequest(): UseMutationResult<AcceptRequestResponse, Error, AcceptVariables> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: AcceptVariables) =>
      apiRequest(`/requests/${id}/accept`, {
        method: "POST",
        body: input,
        schema: acceptRequestResponseSchema,
      }),
    onSettled: async () => {
      await Promise.all(
        [requestKeys.all, ORDERS_KEY, clientKeys.all, PAYMENT_REPORTS_KEY].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}

/**
 * Declines a request.
 *
 * @returns The mutation; its variable is the request id.
 */
export function useDeclineRequest(): UseMutationResult<undefined, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/requests/${id}/decline`, { method: "POST", schema: z.undefined() }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: requestKeys.all }),
  });
}

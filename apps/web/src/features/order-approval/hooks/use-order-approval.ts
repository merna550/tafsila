"use client";
/** Hooks of the approval screen: read the live link, make a link, and send a change request. */
import {
  changeRequestInputSchema,
  orderApprovalLinkSchema,
  orderApprovalStateSchema,
  type ChangeRequestInput,
  type OrderApprovalLink,
  type OrderApprovalState,
} from "@tafsila/schemas";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { orderKeys } from "@/features/orders";
import { ApiError, apiRequest } from "@/shared/api";

/**
 * Loads the live link of an order; an order without one answers 404, which here means "no link yet" (null).
 *
 * @param orderId - Order id.
 * @returns The TanStack query; `data` is the state or null.
 */
export function useOrderApproval(orderId: string): UseQueryResult<OrderApprovalState | null> {
  return useQuery({
    queryKey: [...orderKeys.detail(orderId), "approval"] as const,
    queryFn: async ({ signal }) => {
      try {
        return await apiRequest(`/orders/${orderId}/approval`, { schema: orderApprovalStateSchema, signal });
      } catch (error) {
        if (error instanceof ApiError && error.kind === "not-found") return null;
        throw error;
      }
    },
  });
}

/**
 * Makes the order's approval link. The answer holds the URL (with the token) once: the caller keeps it in memory only.
 *
 * @param orderId - Order id.
 * @returns The mutation.
 */
export function useMakeApprovalLink(orderId: string): UseMutationResult<OrderApprovalLink, Error, void> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiRequest(`/orders/${orderId}/approval`, { method: "POST", schema: orderApprovalLinkSchema }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orderKeys.all }),
  });
}

/**
 * Sends a change request; the answer is the new link, held in memory only.
 *
 * @param orderId - Order id.
 * @returns The mutation; its variable is the body.
 */
export function useChangeRequest(
  orderId: string,
): UseMutationResult<OrderApprovalLink, Error, ChangeRequestInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ChangeRequestInput) =>
      apiRequest(`/orders/${orderId}/change-requests`, {
        method: "POST",
        body: changeRequestInputSchema.parse(body),
        schema: orderApprovalLinkSchema,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: orderKeys.all }),
  });
}

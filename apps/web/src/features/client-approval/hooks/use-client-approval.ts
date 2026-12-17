"use client";
/** Hooks of the client's approval page: read the spec behind the link, approve it, leave a note. No sign-in; the token in the URL is the only credential. */
import {
  approvalStatusResponseSchema,
  publicApprovalSchema,
  type ApprovalStatusResponse,
  type PublicApproval,
} from "@tafsila/schemas";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";

/**
 * Loads the spec behind a link. A 404 error means the link is wrong, expired or replaced (all look the same).
 *
 * @param token - The token from the URL.
 * @returns The TanStack query holding the spec.
 */
export function usePublicApproval(token: string): UseQueryResult<PublicApproval> {
  return useQuery({
    queryKey: ["public-approval", token],
    queryFn: ({ signal }) =>
      apiRequest(`/public/approvals/${token}`, { schema: publicApprovalSchema, signal }),
    retry: false,
    // The first read marks the link opened; reading it again on every focus would only add traffic.
    refetchOnWindowFocus: false,
    staleTime: Infinity,
  });
}

/**
 * Approve or note: sends the step and puts the new state into the cached spec.
 *
 * @param token - The token from the URL.
 * @param step - `approve` or `note`.
 * @returns The mutation; its variable is the note text (ignored by approve).
 */
export function useApprovalStep(
  token: string,
  step: "approve" | "note",
): UseMutationResult<ApprovalStatusResponse, Error, string> {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (text: string) =>
      apiRequest(`/public/approvals/${token}/${step}`, {
        method: "POST",
        body: step === "note" ? { text } : undefined,
        schema: approvalStatusResponseSchema,
      }),
    onSuccess: ({ status }) => {
      client.setQueryData<PublicApproval>(["public-approval", token], (old) =>
        old ? { ...old, status } : old,
      );
    },
  });
}

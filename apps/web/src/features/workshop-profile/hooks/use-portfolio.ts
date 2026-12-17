"use client";
/** Hooks for the portfolio: list, delivered-order photos to pick from, upload, add, remove and reorder. */
import {
  portfolioCandidatesResponseSchema,
  portfolioItemSchema,
  portfolioResponseSchema,
  portfolioUploadSchema,
  type AddPortfolioItemInput,
  type PortfolioCandidate,
  type PortfolioItem,
} from "@tafsila/schemas";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { z } from "zod";
import { apiRequest, uploadToSignedUrl } from "@/shared/api";
import { preparePhoto } from "@/shared/image-prepare";

/** Time before the list is refetched: under the 5 minutes the read URLs last. */
const STALE_MS = 240_000;

/** Query keys of the portfolio. */
const keys = { list: ["portfolio"], candidates: ["portfolio", "candidates"] } as const;

/**
 * Loads the portfolio with signed read URLs.
 *
 * @returns The query; its data is the items in order.
 */
export function usePortfolio(): UseQueryResult<PortfolioItem[]> {
  return useQuery({
    queryKey: keys.list,
    staleTime: STALE_MS,
    queryFn: async ({ signal }) =>
      (await apiRequest("/workshop/portfolio", { schema: portfolioResponseSchema, signal })).items,
  });
}

/**
 * Loads the delivered orders' photos (order title and photos only).
 *
 * @param enabled - Load only while the pick dialog is open.
 * @returns The query; its data is the orders.
 */
export function usePortfolioCandidates(enabled: boolean): UseQueryResult<PortfolioCandidate[]> {
  return useQuery({
    queryKey: keys.candidates,
    enabled,
    staleTime: STALE_MS,
    queryFn: async ({ signal }) =>
      (
        await apiRequest("/workshop/portfolio/candidates", {
          schema: portfolioCandidatesResponseSchema,
          signal,
        })
      ).orders,
  });
}

/**
 * Scales a photo in the browser, signs an upload and sends the file straight to storage.
 *
 * @returns The mutation; its variable is the file and its result the object path to add.
 * @throws {ImagePrepareError} When the file cannot be read or scaled.
 */
export function useUploadPortfolioPhoto(): UseMutationResult<string, Error, File> {
  return useMutation({
    mutationFn: async (file: File) => {
      const blob = await preparePhoto(file);
      const upload = await apiRequest("/workshop/portfolio/upload-url", {
        method: "POST",
        body: { contentType: blob.type, sizeBytes: blob.size },
        schema: portfolioUploadSchema,
      });
      await uploadToSignedUrl(upload.signedUrl, blob);
      return upload.path;
    },
  });
}

/**
 * Adds the chosen photos one after another and refreshes the list (also after a failure, so what was added shows).
 *
 * @returns The mutation; its variable is the add requests.
 */
export function useAddPortfolioItems(): UseMutationResult<void, Error, readonly AddPortfolioItemInput[]> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (inputs: readonly AddPortfolioItemInput[]) => {
      for (const body of inputs)
        await apiRequest("/workshop/portfolio", { method: "POST", body, schema: portfolioItemSchema });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.list }),
  });
}

/**
 * Removes one item.
 *
 * @returns The mutation; its variable is the item id.
 */
export function useRemovePortfolioItem(): UseMutationResult<undefined, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/workshop/portfolio/${id}`, { method: "DELETE", schema: z.undefined() }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: keys.list }),
  });
}

/**
 * Saves a new order of the items; the list shows the new order at once.
 *
 * @returns The mutation; its variable is every item id in the new order.
 */
export function useReorderPortfolio(): UseMutationResult<PortfolioItem[], Error, readonly string[]> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (ids: readonly string[]) =>
      (
        await apiRequest("/workshop/portfolio/order", {
          method: "PUT",
          body: { ids },
          schema: portfolioResponseSchema,
        })
      ).items,
    onSuccess: (items) => queryClient.setQueryData(keys.list, items),
  });
}

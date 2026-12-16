"use client";
/** Hooks that change stock: add an item, hide it, record a movement. Each refreshes the cached lists when it succeeds. */
import {
  stockItemSchema,
  stockMovementResultSchema,
  type CreateStockItemInput,
  type CreateStockMovementInput,
  type StockItem,
} from "@tafsila/schemas";
import { useMutation, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";
import { stockKeys } from "./query-keys";

/**
 * Returns a function that marks every cached stock list, summary and order use as stale.
 *
 * @returns The invalidation function.
 */
function useInvalidateStock(): () => Promise<unknown> {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: stockKeys.all }),
      queryClient.invalidateQueries({ queryKey: stockKeys.usesAll }),
    ]);
}

/**
 * Adds an item with quantity 0.
 *
 * @returns The mutation; its result is the new item.
 */
export function useCreateStockItem(): UseMutationResult<StockItem, Error, CreateStockItemInput> {
  const invalidate = useInvalidateStock();
  return useMutation({
    mutationFn: (input: CreateStockItemInput) =>
      apiRequest("/stock", { method: "POST", body: input, schema: stockItemSchema }),
    onSuccess: invalidate,
  });
}

/**
 * Hides an item from the list (its history stays).
 *
 * @returns The mutation; its variable is the item id.
 */
export function useArchiveStockItem(): UseMutationResult<StockItem, Error, string> {
  const invalidate = useInvalidateStock();
  return useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/stock/${id}`, { method: "PATCH", body: { archived: true }, schema: stockItemSchema }),
    onSuccess: invalidate,
  });
}

/** What {@link useAddMovement} sends. */
export interface AddMovementVariables {
  /** The item the movement is on. */
  readonly itemId: string;
  /** The purchase, use or adjustment. */
  readonly input: CreateStockMovementInput;
}

/**
 * Records a purchase, a use (optionally on an order) or an adjustment.
 *
 * @returns The mutation; a use above what is held fails with STOCK_NOT_ENOUGH.
 */
export function useAddMovement(): UseMutationResult<unknown, Error, AddMovementVariables> {
  const invalidate = useInvalidateStock();
  return useMutation({
    mutationFn: ({ itemId, input }: AddMovementVariables) =>
      apiRequest(`/stock/${itemId}/movements`, {
        method: "POST",
        body: input,
        schema: stockMovementResultSchema,
      }),
    onSuccess: invalidate,
  });
}

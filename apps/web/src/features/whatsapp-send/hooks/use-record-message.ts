"use client";
/** Hook that records, best effort, that a ready message was opened for an order (POST /api/orders/{id}/messages: the kind only, never the text). */
import { orderEventSchema, type OrderMessageInput } from "@tafsila/schemas";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";

/**
 * Prepares the call that writes the `message` event.
 *
 * @returns A function that fires the call and never throws: a failure must not stop WhatsApp from opening.
 */
export function useRecordMessage(): (orderId: string, kind: OrderMessageInput["kind"]) => void {
  const mutation = useMutation({
    mutationFn: ({ orderId, kind }: { orderId: string; kind: OrderMessageInput["kind"] }) =>
      apiRequest(`/orders/${orderId}/messages`, { method: "POST", body: { kind }, schema: orderEventSchema }),
  });
  return (orderId, kind) => mutation.mutate({ orderId, kind });
}

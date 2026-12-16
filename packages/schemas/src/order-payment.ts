/** Order payment contract for /api/orders/{id}/payments (SRS FR-WS-08, FR-ORD-04): the ledger of what a client paid. */
import { z } from "zod";

/** Largest amount accepted, in piastres (10 million EGP): a typo guard, not a business limit. */
const MAX_PIASTRES = 1_000_000_000;
/** Longest receiver name, note and void reason accepted. */
const MAX_RECEIVER_LENGTH = 120;
const MAX_NOTE_LENGTH = 500;
const MAX_REASON_LENGTH = 300;

/** How a payment reached the workshop. Tafsila records it, it never moves the money (ADR-410). */
export const ORDER_PAYMENT_METHODS = ["cash", "instapay", "wallet", "bank", "other"] as const;

/** One payment method. */
export const orderPaymentMethodSchema = z.enum(ORDER_PAYMENT_METHODS).meta({ example: "cash" });

/** Parsed payment method. */
export type OrderPaymentMethod = z.infer<typeof orderPaymentMethodSchema>;

/** A payment amount in piastres: a whole number above zero. */
const amountSchema = z.number().int().min(1).max(MAX_PIASTRES).meta({ example: 50000 });

/** A calendar day, `YYYY-MM-DD`. */
const daySchema = z.iso.date().meta({ example: "2026-12-16" });

/** A payment as the API returns it; a voided one keeps its row with the reason. */
export const orderPaymentSchema = z.object({
  id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000e1" }),
  orderId: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000c2" }),
  amountPiastres: amountSchema,
  method: orderPaymentMethodSchema,
  paidOn: daySchema,
  receivedBy: z.string().meta({ example: "منى" }),
  note: z.string().nullable().meta({ example: "عربون" }),
  voidedAt: z.iso.datetime({ offset: true }).nullable(),
  voidReason: z.string().nullable().meta({ example: "سُجّلت مرتين" }),
  createdAt: z.iso.datetime({ offset: true }).meta({ example: "2026-12-16T10:00:00.000Z" }),
});

/** Parsed payment. */
export type OrderPayment = z.infer<typeof orderPaymentSchema>;

/** Body of POST /api/orders/{id}/payments. The date defaults to today (Cairo) and the receiver to the account name. */
export const createOrderPaymentInputSchema = z.object({
  amountPiastres: amountSchema,
  method: orderPaymentMethodSchema,
  paidOn: daySchema.optional(),
  receivedBy: z.string().trim().min(1).max(MAX_RECEIVER_LENGTH).optional().meta({ example: "منى" }),
  note: z.string().trim().min(1).max(MAX_NOTE_LENGTH).optional().meta({ example: "عربون" }),
});

/** Parsed create-payment body. */
export type CreateOrderPaymentInput = z.infer<typeof createOrderPaymentInputSchema>;

/** Body of POST /api/order-payments/{id}/void. */
export const voidOrderPaymentInputSchema = z.object({
  reason: z.string().trim().min(1).max(MAX_REASON_LENGTH).meta({ example: "سُجّلت مرتين" }),
});

/** Parsed void body. */
export type VoidOrderPaymentInput = z.infer<typeof voidOrderPaymentInputSchema>;

/** Response of GET /api/orders/{id}/payments, oldest first (voided ones included). */
export const orderPaymentListSchema = z.object({ items: z.array(orderPaymentSchema) });

/** Parsed payment list. */
export type OrderPaymentList = z.infer<typeof orderPaymentListSchema>;

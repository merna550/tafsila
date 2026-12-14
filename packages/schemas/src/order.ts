/** Order contract for /api/orders (SRS FR-ORD-01..05): a piece of sewing work for a client, its stage and its money. */
import { z } from "zod";
import { pageOf, pageQuerySchema } from "./pagination";

/** Longest order title and note accepted. */
const MAX_TITLE_LENGTH = 120;
const MAX_NOTES_LENGTH = 2000;
/** Largest amount accepted, in piastres (10 million EGP): a typo guard, not a business limit. */
const MAX_PIASTRES = 1_000_000_000;

/** The stages of an order, in the order the work moves through them (canvas `Main`: stage colours). */
export const ORDER_STAGES = [
  "waiting_deposit",
  "measuring",
  "sewing",
  "fitting",
  "ready",
  "delivered",
] as const;

/** One stage of an order. */
export const orderStageSchema = z.enum(ORDER_STAGES).meta({ example: "sewing" });

/** Parsed order stage. */
export type OrderStage = z.infer<typeof orderStageSchema>;

/** An amount in piastres (1 EGP = 100), a whole number. */
const piastres = z.number().int().min(0).max(MAX_PIASTRES);

/** What the order is for, e.g. "فستان سهرة": trimmed, 1 to 120 characters. */
const titleSchema = z.string().trim().min(1).max(MAX_TITLE_LENGTH).meta({ example: "فستان سهرة" });

/** Free notes; null clears them. */
const notesSchema = z.string().trim().max(MAX_NOTES_LENGTH).meta({ example: "القماش من العميلة" });

/** A calendar day, `YYYY-MM-DD`. */
const dueDateSchema = z.iso.date().meta({ example: "2026-12-30" });

/** An order as the API returns it, with the client's name so the board needs no second call. */
export const orderSchema = z.object({
  id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000b1" }),
  clientId: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000a1" }),
  clientName: z.string().meta({ example: "منى أحمد" }),
  title: titleSchema,
  stage: orderStageSchema,
  pricePiastres: piastres.meta({ example: 250000, description: "Agreed price" }),
  paidPiastres: piastres.meta({ example: 100000, description: "Received so far; never above the price" }),
  dueDate: dueDateSchema.nullable(),
  notes: notesSchema.nullable(),
  createdAt: z.iso.datetime().meta({ example: "2026-12-12T10:00:00.000Z" }),
  updatedAt: z.iso.datetime().meta({ example: "2026-12-12T10:00:00.000Z" }),
});

/** Parsed order. */
export type Order = z.infer<typeof orderSchema>;

/** Body of POST /api/orders. `paidPiastres` is the deposit taken now. */
export const createOrderInputSchema = z.object({
  clientId: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000a1" }),
  title: titleSchema,
  pricePiastres: piastres.default(0),
  paidPiastres: piastres.default(0),
  dueDate: dueDateSchema.optional(),
  notes: notesSchema.optional(),
});

/** Parsed create-order body. */
export type CreateOrderInput = z.infer<typeof createOrderInputSchema>;

/** Body of PATCH /api/orders/{id}: at least one field. */
export const updateOrderInputSchema = z
  .object({
    title: titleSchema.optional(),
    pricePiastres: piastres.optional(),
    paidPiastres: piastres.optional(),
    dueDate: dueDateSchema.nullable().optional(),
    notes: notesSchema.nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: "Send at least one field to change",
  });

/** Parsed update-order body. */
export type UpdateOrderInput = z.infer<typeof updateOrderInputSchema>;

/** Body of POST /api/orders/{id}/stage. Any stage is allowed: a fitting can send the order back to sewing. */
export const changeOrderStageInputSchema = z.object({ stage: orderStageSchema });

/** Parsed change-stage body. */
export type ChangeOrderStageInput = z.infer<typeof changeOrderStageInputSchema>;

/** Query of GET /api/orders. */
export const listOrdersQuerySchema = pageQuerySchema.extend({
  stage: orderStageSchema.optional(),
  clientId: z.uuid().optional().meta({ description: "Only this client's orders" }),
});

/** Parsed list-orders query. */
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;

/** Response of GET /api/orders. */
export const orderPageSchema = pageOf(orderSchema);

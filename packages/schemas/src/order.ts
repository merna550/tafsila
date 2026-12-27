/** Order contract for /api/orders (SRS FR-ORD-01..05): a piece of sewing work for a client, its stage and its money. */
import { z } from "zod";
import { pageOf, pageQuerySchema } from "./pagination";

/** Longest order title and note accepted. */
const MAX_TITLE_LENGTH = 120;
const MAX_NOTES_LENGTH = 2000;
/** Longest garment name, fabric note and order search text accepted. */
const MAX_GARMENT_LENGTH = 60;
const MAX_FABRIC_NOTE_LENGTH = 200;
const MAX_SEARCH_LENGTH = 80;
/** The first order number of a workshop. */
export const FIRST_ORDER_NUMBER = 1001;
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

/** The kinds of appointment an order can have next. */
export const APPOINTMENT_KINDS = ["measuring", "fitting", "delivery"] as const;

/** The next time the client is expected: a moment (with its UTC offset) and what it is for. */
export const appointmentSchema = z.object({
  at: z.iso.datetime({ offset: true }).meta({ example: "2026-12-20T09:00:00+02:00" }),
  kind: z.enum(APPOINTMENT_KINDS).meta({ example: "fitting" }),
});

/** Parsed appointment. */
export type OrderAppointment = z.infer<typeof appointmentSchema>;

/** Garment name, e.g. "فستان": trimmed, 1 to 60 characters. */
const garmentSchema = z.string().trim().min(1).max(MAX_GARMENT_LENGTH).meta({ example: "فستان سهرة" });

/** Fabric or lining note: trimmed, 1 to 200 characters. */
const fabricNoteSchema = z.string().trim().min(1).max(MAX_FABRIC_NOTE_LENGTH).meta({ example: "ساتان أسود" });

/** The stock item a fabric or lining note was picked from (SRS FR-WS-05); the note stays the agreed text. */
const stockItemLink = z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000d1" });

/** The pattern and measurement links an order can hold (all optional ids). */
const linkFields = {
  designId: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000f2" }),
  patternVersionId: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000e1" }),
  measurementSetId: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000d1" }),
};

/** How far the order's live approval link has got (a superseded link is not live). */
export const ORDER_APPROVAL_STATUSES = ["sent", "opened", "noted", "approved"] as const;

/** An order as the API returns it, with the client's name so the board needs no second call. */
export const orderSchema = z.object({
  id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000b1" }),
  clientId: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000a1" }),
  clientName: z.string().meta({ example: "منى أحمد" }),
  number: z
    .number()
    .int()
    .min(FIRST_ORDER_NUMBER)
    .meta({ example: 1001, description: "Short number per workshop, never reused" }),
  title: titleSchema,
  garmentType: garmentSchema.nullable(),
  fabricNote: fabricNoteSchema.nullable(),
  fabricItemId: stockItemLink
    .nullable()
    .meta({ description: "Stock item the fabric was picked from; null when typed by hand" }),
  liningNote: fabricNoteSchema.nullable(),
  liningItemId: stockItemLink
    .nullable()
    .meta({ description: "Stock item the lining was picked from; null when typed by hand" }),
  nextAppointment: appointmentSchema.nullable(),
  designId: linkFields.designId.nullable(),
  patternVersionId: linkFields.patternVersionId.nullable(),
  measurementSetId: linkFields.measurementSetId.nullable(),
  deliveredAt: z.iso
    .datetime({ offset: true })
    .nullable()
    .meta({ description: "When the order was last moved to delivered; null while it is in another stage" }),
  stage: orderStageSchema,
  approvalStatus: z
    .enum(ORDER_APPROVAL_STATUSES)
    .nullable()
    .optional()
    .meta({ description: "State of the live client approval link; null when the order has none" }),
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
export const createOrderInputSchema = z
  .object({
    clientId: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000a1" }),
    title: titleSchema,
    pricePiastres: piastres.default(0),
    paidPiastres: piastres.default(0),
    dueDate: dueDateSchema.optional(),
    notes: notesSchema.optional(),
    garmentType: garmentSchema.optional(),
    fabricNote: fabricNoteSchema.optional(),
    fabricItemId: stockItemLink.optional(),
    liningNote: fabricNoteSchema.optional(),
    liningItemId: stockItemLink.optional(),
    nextAppointment: appointmentSchema.optional(),
    designId: linkFields.designId.optional(),
    patternVersionId: linkFields.patternVersionId.optional(),
    measurementSetId: linkFields.measurementSetId.optional(),
  })
  .refine((value) => !value.fabricItemId || value.fabricNote, {
    message: "A fabric item needs its fabric note",
    path: ["fabricItemId"],
  })
  .refine((value) => !value.liningItemId || value.liningNote, {
    message: "A lining item needs its lining note",
    path: ["liningItemId"],
  });

/** Parsed create-order body. */
export type CreateOrderInput = z.infer<typeof createOrderInputSchema>;

/** Body of PATCH /api/orders/{id}: at least one field. `paidPiastres` is only parsed so the API can answer 422 with a pointer to the payments route. */
export const updateOrderInputSchema = z
  .object({
    title: titleSchema.optional(),
    pricePiastres: piastres.optional(),
    paidPiastres: piastres
      .optional()
      .meta({ deprecated: true, description: "Refused with PAID_FIELD_MOVED: record a payment instead" }),
    dueDate: dueDateSchema.nullable().optional(),
    notes: notesSchema.nullable().optional(),
    garmentType: garmentSchema.nullable().optional(),
    fabricNote: fabricNoteSchema.nullable().optional(),
    fabricItemId: stockItemLink.nullable().optional(),
    liningNote: fabricNoteSchema.nullable().optional(),
    liningItemId: stockItemLink.nullable().optional(),
    nextAppointment: appointmentSchema.nullable().optional(),
    designId: linkFields.designId.nullable().optional(),
    patternVersionId: linkFields.patternVersionId.nullable().optional(),
    measurementSetId: linkFields.measurementSetId.nullable().optional(),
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
  q: z.string().trim().min(1).max(MAX_SEARCH_LENGTH).optional().meta({
    description:
      "Search in the title and the client's name; digits (with an optional #) match the order number",
  }),
  appointmentOn: z.iso
    .date()
    .optional()
    .meta({ description: "Only orders whose next appointment falls on this Cairo day, soonest first" }),
});

/** Parsed list-orders query. */
export type ListOrdersQuery = z.infer<typeof listOrdersQuerySchema>;

/** Response of GET /api/orders. */
export const orderPageSchema = pageOf(orderSchema);

/** The ready messages the workshop can send from an order (the text itself is never stored). */
export const ORDER_MESSAGE_KINDS = [
  "stageUpdate",
  "paymentReminder",
  "fittingAppointment",
  "paymentReceipt",
] as const;

/** Body of POST /api/orders/{id}/messages: which message was opened in WhatsApp, never its text. */
export const orderMessageInputSchema = z.object({
  kind: z.enum(ORDER_MESSAGE_KINDS).meta({ example: "stageUpdate" }),
});

/** Parsed send-message body. */
export type OrderMessageInput = z.infer<typeof orderMessageInputSchema>;

/** The kinds of event an order history can hold (`created` and `stage` by triggers, `message` by the API, the rest by later issues). */
export const ORDER_EVENT_KINDS = [
  "created",
  "stage",
  "payment",
  "payment_void",
  "approval_sent",
  "approval_opened",
  "approval_note",
  "approval_approved",
  "fitting",
  "message",
  "price",
  "change_request",
] as const;

/** One entry of an order's history. */
export const orderEventSchema = z.object({
  id: z.uuid().meta({ example: "00000000-0000-4000-8000-0000000000c1" }),
  kind: z.enum(ORDER_EVENT_KINDS).meta({ example: "stage" }),
  fromStage: orderStageSchema.nullable(),
  toStage: orderStageSchema.nullable(),
  actorId: z.uuid().nullable().meta({ description: "Who did it; null for the seed or the system" }),
  data: z.record(z.string(), z.unknown()).meta({ description: "Extra details of the kind" }),
  at: z.iso.datetime({ offset: true }).meta({ example: "2026-12-12T10:00:00.000Z" }),
});

/** Parsed order event. */
export type OrderEvent = z.infer<typeof orderEventSchema>;

/** Response of GET /api/orders/{id}/events, oldest first. */
export const orderEventListSchema = z.object({ items: z.array(orderEventSchema) });

/** Parsed event list. */
export type OrderEventList = z.infer<typeof orderEventListSchema>;

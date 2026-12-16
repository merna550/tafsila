/** Form schema of the create/edit order dialog. Messages are keys of `orders.form.errors`, translated by the form. */
import type { CreateOrderInput, Order, UpdateOrderInput } from "@tafsila/schemas";
import { z } from "zod";
import { parsePiastres, piastresToInput } from "./order-view";

/** Longest title and notes, as in the API contract (`@tafsila/schemas` order.ts). */
export const MAX_TITLE_LENGTH = 120;
export const MAX_NOTES_LENGTH = 2000;

/** Keys of `orders.form.errors` that the schema uses as messages. */
export const ORDER_FORM_ERROR_KEYS = [
  "clientRequired",
  "titleRequired",
  "titleTooLong",
  "moneyInvalid",
  "paidTooHigh",
  "notesTooLong",
] as const;

/** One key of `orders.form.errors`. */
export type OrderFormErrorKey = (typeof ORDER_FORM_ERROR_KEYS)[number];

/**
 * Tells whether a message is one of the schema's keys (otherwise it is text that came from the API).
 *
 * @param message - A field error message.
 * @returns True for a key of `orders.form.errors`.
 */
export function isOrderFormErrorKey(message: string): message is OrderFormErrorKey {
  return (ORDER_FORM_ERROR_KEYS as readonly string[]).includes(message);
}

/** The dialog's fields; money is pounds as typed, the date is `YYYY-MM-DD` or "". */
export const orderFormSchema = z
  .object({
    clientId: z.string().min(1, "clientRequired"),
    title: z.string().trim().min(1, "titleRequired").max(MAX_TITLE_LENGTH, "titleTooLong"),
    price: z.string().refine((value) => parsePiastres(value) !== null, "moneyInvalid"),
    paid: z.string().refine((value) => parsePiastres(value) !== null, "moneyInvalid"),
    dueDate: z.string(),
    notes: z.string().trim().max(MAX_NOTES_LENGTH, "notesTooLong"),
  })
  .refine((v) => (parsePiastres(v.paid) ?? 0) <= (parsePiastres(v.price) ?? 0), {
    path: ["paid"],
    message: "paidTooHigh",
  });

/** Values of the dialog. */
export type OrderFormValues = z.infer<typeof orderFormSchema>;

/** Starting values of an empty dialog. */
export const EMPTY_ORDER_FORM: OrderFormValues = {
  clientId: "",
  title: "",
  price: "",
  paid: "",
  dueDate: "",
  notes: "",
};

/**
 * Starting values for editing an order.
 *
 * @param order - The order.
 * @returns Form values.
 */
export function orderToForm(order: Order): OrderFormValues {
  return {
    clientId: order.clientId,
    title: order.title,
    price: order.pricePiastres === 0 ? "" : piastresToInput(order.pricePiastres),
    paid: order.paidPiastres === 0 ? "" : piastresToInput(order.paidPiastres),
    dueDate: order.dueDate ?? "",
    notes: order.notes ?? "",
  };
}

/**
 * Body of POST /api/orders (empty optional fields are left out).
 *
 * @param values - Validated form values.
 * @returns The create body.
 */
export function toCreateBody(values: OrderFormValues): CreateOrderInput {
  return {
    clientId: values.clientId,
    title: values.title,
    pricePiastres: parsePiastres(values.price) ?? 0,
    paidPiastres: parsePiastres(values.paid) ?? 0,
    ...(values.dueDate === "" ? {} : { dueDate: values.dueDate }),
    ...(values.notes === "" ? {} : { notes: values.notes }),
  };
}

/**
 * Body of PATCH /api/orders/{id} (empty date and notes clear the field with null). The paid amount is not part of it: payments change it.
 *
 * @param values - Validated form values.
 * @returns The update body.
 */
export function toUpdateBody(values: OrderFormValues): UpdateOrderInput {
  return {
    title: values.title,
    pricePiastres: parsePiastres(values.price) ?? 0,
    dueDate: values.dueDate === "" ? null : values.dueDate,
    notes: values.notes === "" ? null : values.notes,
  };
}

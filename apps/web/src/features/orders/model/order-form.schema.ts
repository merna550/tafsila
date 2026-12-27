/** Form schema of the create/edit order dialog. Messages are keys of `orders.form.errors`, translated by the form. */
import type { CreateOrderInput, CreateSetFromChartInput, Order, UpdateOrderInput } from "@tafsila/schemas";
import { parseCm } from "@tafsila/utils";
import { z } from "zod";
import { parsePiastres, piastresToInput } from "@/entities/order";

/** Longest title and notes, as in the API contract (`@tafsila/schemas` order.ts). */
export const MAX_TITLE_LENGTH = 120;
export const MAX_NOTES_LENGTH = 2000;
/** Longest garment type and fabric or lining note, as in the API contract. */
export const MAX_GARMENT_LENGTH = 60;
export const MAX_FABRIC_NOTE_LENGTH = 200;
/** Hour (Cairo winter time, UTC+2) a fitting date is stored at: noon keeps the Cairo day right all year. */
const FITTING_TIME = "T12:00:00+02:00";

/** Keys of `orders.form.errors` that the schema uses as messages. */
export const ORDER_FORM_ERROR_KEYS = [
  "clientRequired",
  "titleRequired",
  "titleTooLong",
  "moneyInvalid",
  "paidTooHigh",
  "notesTooLong",
  "garmentTooLong",
  "fabricTooLong",
  "patternIncomplete",
  "chartSizeRequired",
  "overrideInvalid",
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

/**
 * Tells what is wrong with the changed value of a ready size: a value without a measurement, or text that is not centimetres.
 *
 * @param v - The chart fields of the form.
 * @returns A short reason, or null when the change is fine or absent.
 */
function overrideProblem(v: { readonly overrideField: string; readonly overrideCm: string }): string | null {
  if (v.overrideField === "" && v.overrideCm.trim() === "") return null;
  return v.overrideField !== "" && parseCm(v.overrideCm).kind === "value" ? null : "invalid";
}

/** The dialog's fields; money is pounds as typed, the date is `YYYY-MM-DD` or "". */
export const orderFormSchema = z
  .object({
    clientId: z.string().min(1, "clientRequired"),
    title: z.string().trim().min(1, "titleRequired").max(MAX_TITLE_LENGTH, "titleTooLong"),
    price: z.string().refine((value) => parsePiastres(value) !== null, "moneyInvalid"),
    paid: z.string().refine((value) => parsePiastres(value) !== null, "moneyInvalid"),
    dueDate: z.string(),
    garmentType: z.string().trim().max(MAX_GARMENT_LENGTH, "garmentTooLong"),
    fabricNote: z.string().trim().max(MAX_FABRIC_NOTE_LENGTH, "fabricTooLong"),
    liningNote: z.string().trim().max(MAX_FABRIC_NOTE_LENGTH, "fabricTooLong"),
    fabricItemId: z.string(),
    liningItemId: z.string(),
    fittingDate: z.string(),
    designId: z.string(),
    patternVersionId: z.string(),
    measurementSetId: z.string(),
    chartId: z.string(),
    chartSize: z.string(),
    overrideField: z.string(),
    overrideCm: z.string(),
    notes: z.string().trim().max(MAX_NOTES_LENGTH, "notesTooLong"),
  })
  .refine((v) => (v.designId === "") === (v.patternVersionId === ""), {
    path: ["patternVersionId"],
    message: "patternIncomplete",
  })
  .refine((v) => v.chartId === "" || v.chartSize !== "", {
    path: ["chartSize"],
    message: "chartSizeRequired",
  })
  .refine((v) => overrideProblem(v) === null, { path: ["overrideCm"], message: "overrideInvalid" })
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
  garmentType: "",
  fabricNote: "",
  liningNote: "",
  fabricItemId: "",
  liningItemId: "",
  fittingDate: "",
  designId: "",
  patternVersionId: "",
  measurementSetId: "",
  chartId: "",
  chartSize: "",
  overrideField: "",
  overrideCm: "",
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
    garmentType: order.garmentType ?? "",
    fabricNote: order.fabricNote ?? "",
    liningNote: order.liningNote ?? "",
    fabricItemId: order.fabricItemId ?? "",
    liningItemId: order.liningItemId ?? "",
    fittingDate: fittingDay(order),
    ...linksToForm(order),
    chartId: "",
    chartSize: "",
    overrideField: "",
    overrideCm: "",
    notes: order.notes ?? "",
  };
}

/** Length of a `YYYY-MM-DD` date. */
const DATE_LENGTH = 10;

/**
 * The fitting day of an order's next appointment, as `YYYY-MM-DD`.
 *
 * @param order - The order.
 * @returns The day, or "" when the next appointment is not a fitting.
 */
function fittingDay(order: Order): string {
  const next = order.nextAppointment;
  return next?.kind === "fitting" ? next.at.slice(0, DATE_LENGTH) : "";
}

/**
 * The pattern and measurement links of an order as form text.
 *
 * @param order - The order.
 * @returns The three link fields ("" when not linked).
 */
function linksToForm(
  order: Order,
): Pick<OrderFormValues, "designId" | "patternVersionId" | "measurementSetId"> {
  return {
    designId: order.designId ?? "",
    patternVersionId: order.patternVersionId ?? "",
    measurementSetId: order.measurementSetId ?? "",
  };
}

/**
 * The text of an optional field as an API value: left out when empty.
 *
 * @param key - API field name.
 * @param value - Field text.
 * @returns An object with the one key, or an empty object.
 */
function optional<K extends string>(key: K, value: string): Partial<Record<K, string>> {
  return value === "" ? {} : ({ [key]: value } as Record<K, string>);
}

/**
 * The fitting date as the order's next appointment (nothing when empty).
 *
 * @param fittingDate - `YYYY-MM-DD` or "".
 * @returns The appointment or null.
 */
function fittingAppointment(fittingDate: string): { at: string; kind: "fitting" } | null {
  return fittingDate === "" ? null : { at: `${fittingDate}${FITTING_TIME}`, kind: "fitting" };
}

/**
 * Body of POST /api/orders (empty optional fields are left out).
 *
 * @param values - Validated form values.
 * @returns The create body.
 */
export function toCreateBody(values: OrderFormValues): CreateOrderInput {
  const fitting = fittingAppointment(values.fittingDate);
  return {
    clientId: values.clientId,
    title: values.title,
    pricePiastres: parsePiastres(values.price) ?? 0,
    paidPiastres: parsePiastres(values.paid) ?? 0,
    ...optional("dueDate", values.dueDate),
    ...optional("notes", values.notes),
    ...optional("garmentType", values.garmentType),
    ...optional("fabricNote", values.fabricNote),
    ...optional("liningNote", values.liningNote),
    // An item id is only valid with its text; the picker clears the id when the text is cleared or typed over.
    ...optional("fabricItemId", values.fabricNote === "" ? "" : values.fabricItemId),
    ...optional("liningItemId", values.liningNote === "" ? "" : values.liningItemId),
    ...optional("designId", values.designId),
    ...optional("patternVersionId", values.patternVersionId),
    ...optional("measurementSetId", values.measurementSetId),
    ...(fitting === null ? {} : { nextAppointment: fitting }),
  };
}

/**
 * The stock item links of an update: an item id travels with its text only, and null clears the link.
 *
 * @param values - Validated form values.
 * @returns The two item ids (null when unlinked).
 */
function stockLinksBody(values: OrderFormValues): Pick<UpdateOrderInput, "fabricItemId" | "liningItemId"> {
  /**
   * One link: the id, or null without a text or an id.
   *
   * @param note - The side's text.
   * @param id - The side's item id.
   * @returns The id or null.
   */
  const link = (note: string, id: string): string | null => (note === "" || id === "" ? null : id);
  return {
    fabricItemId: link(values.fabricNote, values.fabricItemId),
    liningItemId: link(values.liningNote, values.liningItemId),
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
    garmentType: values.garmentType === "" ? null : values.garmentType,
    fabricNote: values.fabricNote === "" ? null : values.fabricNote,
    liningNote: values.liningNote === "" ? null : values.liningNote,
    ...stockLinksBody(values),
    designId: values.designId === "" ? null : values.designId,
    patternVersionId: values.patternVersionId === "" ? null : values.patternVersionId,
    measurementSetId: values.measurementSetId === "" ? null : values.measurementSetId,
    nextAppointment: fittingAppointment(values.fittingDate),
  };
}

/**
 * Body of POST /api/measurements/from-chart for a new order's "ready size" choice (the changed value in millimetres).
 *
 * @param values - Validated form values with a chart chosen.
 * @returns The from-chart body.
 */
export function toFromChartBody(values: OrderFormValues): CreateSetFromChartInput {
  const parsed = parseCm(values.overrideCm);
  const changed =
    values.overrideField !== "" && parsed.kind === "value" ? { [values.overrideField]: parsed.mm } : {};
  return {
    clientId: values.clientId,
    chartId: values.chartId,
    size: values.chartSize,
    overrides: changed,
  };
}

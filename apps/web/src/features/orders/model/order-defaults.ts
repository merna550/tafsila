/** The order-detail fields (#427) a plain order has: no garment, notes, appointment, links or delivery. Used by fixtures and sample data. */
import type { Order } from "@tafsila/schemas";

/** Detail fields of an order that has only the basics filled in. */
export const ORDER_DETAIL_DEFAULTS: Pick<
  Order,
  | "number"
  | "garmentType"
  | "fabricNote"
  | "liningNote"
  | "nextAppointment"
  | "designId"
  | "patternVersionId"
  | "measurementSetId"
  | "deliveredAt"
> = {
  number: 1001,
  garmentType: null,
  fabricNote: null,
  liningNote: null,
  nextAppointment: null,
  designId: null,
  patternVersionId: null,
  measurementSetId: null,
  deliveredAt: null,
};

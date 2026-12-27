/** Pure model of the change-request dialog: what the form holds, which fields really changed, and the body to send (FR-WS-20). */
import {
  MAX_CHANGE_REASON,
  type ChangeRequestChanges,
  type ChangeRequestInput,
  type Order,
} from "@tafsila/schemas";
import { parsePiastres, piastresToInput } from "@/entities/order";

/** What the dialog's fields hold (text, as typed). */
export interface ChangeRequestValues {
  readonly price: string;
  readonly dueDate: string;
  readonly fabricNote: string;
  readonly liningNote: string;
  /** The stock item the fabric text was picked from, "" when typed by hand. */
  readonly fabricItemId: string;
  /** The stock item the lining text was picked from, "" when typed by hand. */
  readonly liningItemId: string;
  /** Chosen version id, "" for keep. */
  readonly patternVersionId: string;
  readonly reason: string;
}

/** What changed, ready for the confirmation text. */
export interface ChangeSummary {
  readonly price?: { readonly from: number; readonly to: number };
  readonly due?: { readonly from: string | null; readonly to: string };
  readonly fabric?: string;
  readonly lining?: string;
  readonly version: boolean;
}

/** The result of checking the form. */
export interface ChangeCheck {
  /** The fields that really differ from the order. */
  readonly summary: ChangeSummary;
  /** The body to send, or undefined while the form is not ready. */
  readonly input: ChangeRequestInput | undefined;
  /** Which field is wrong, if any. */
  readonly error: "price" | "reason" | undefined;
  /** True when at least one field changed. */
  readonly hasChange: boolean;
}

/** The fields and the summary built together. */
interface Compared {
  readonly changes: ChangeRequestChanges;
  readonly summary: ChangeSummary;
}

/**
 * The starting values: the order as it is now.
 *
 * @param order - The order.
 * @returns The form values.
 */
export function initialValues(order: Order): ChangeRequestValues {
  return {
    price: piastresToInput(order.pricePiastres),
    dueDate: order.dueDate ?? "",
    fabricNote: order.fabricNote ?? "",
    liningNote: order.liningNote ?? "",
    fabricItemId: order.fabricItemId ?? "",
    liningItemId: order.liningItemId ?? "",
    patternVersionId: "",
    reason: "",
  };
}

/**
 * Compares the price and the delivery day with the order.
 *
 * @param order - The order as it is now.
 * @param values - The form.
 * @param price - The parsed price, or null when it is not an amount.
 * @returns The changes and the summary of these two fields.
 */
function compareNumbers(order: Order, values: ChangeRequestValues, price: number | null): Compared {
  const priceChanged = price !== null && price !== order.pricePiastres;
  const dueChanged = values.dueDate !== "" && values.dueDate !== order.dueDate;
  return {
    changes: {
      ...(priceChanged ? { pricePiastres: price } : {}),
      ...(dueChanged ? { dueDate: values.dueDate } : {}),
    },
    summary: {
      version: false,
      ...(priceChanged ? { price: { from: order.pricePiastres, to: price } } : {}),
      ...(dueChanged ? { due: { from: order.dueDate, to: values.dueDate } } : {}),
    },
  };
}

/**
 * The stock item a changed text was picked from, left out when the text was typed by hand.
 *
 * @param key - API field name.
 * @param id - The picked item id, or "".
 * @returns An object with the one key, or an empty object.
 */
function itemOf<K extends "fabricItemId" | "liningItemId">(key: K, id: string): Partial<Record<K, string>> {
  return id === "" ? {} : ({ [key]: id } as Record<K, string>);
}

/**
 * Compares the fabric, the lining and the pattern version with the order. A cleared text field is not a change (the API cannot
 * blank a locked field in a request).
 *
 * @param order - The order as it is now.
 * @param values - The form.
 * @returns The changes and the summary of these fields.
 */
function compareTexts(order: Order, values: ChangeRequestValues): Compared {
  const fabric = values.fabricNote.trim();
  const lining = values.liningNote.trim();
  const fabricChanged = fabric !== "" && fabric !== order.fabricNote;
  const liningChanged = lining !== "" && lining !== order.liningNote;
  const versionChanged = values.patternVersionId !== "" && values.patternVersionId !== order.patternVersionId;
  // The item id travels with its text only: the client approved the text, so a new id for the same text is not a change.
  return {
    changes: {
      ...(fabricChanged ? { fabricNote: fabric, ...itemOf("fabricItemId", values.fabricItemId) } : {}),
      ...(liningChanged ? { liningNote: lining, ...itemOf("liningItemId", values.liningItemId) } : {}),
      ...(versionChanged ? { patternVersionId: values.patternVersionId } : {}),
    },
    summary: {
      version: versionChanged,
      ...(fabricChanged ? { fabric } : {}),
      ...(liningChanged ? { lining } : {}),
    },
  };
}

/**
 * Names the field that is wrong, if any.
 *
 * @param price - The parsed price, or null.
 * @param reason - The trimmed reason.
 * @returns "price", "reason" or undefined.
 */
function errorOf(price: number | null, reason: string): ChangeCheck["error"] {
  if (price === null) return "price";
  return reason.length === 0 || reason.length > MAX_CHANGE_REASON ? "reason" : undefined;
}

/**
 * Compares the form with the order and builds the request: only fields that differ are sent.
 *
 * @param order - The order as it is now.
 * @param values - The form.
 * @returns The check.
 */
export function checkChangeRequest(order: Order, values: ChangeRequestValues): ChangeCheck {
  const price = parsePiastres(values.price);
  const numbers = compareNumbers(order, values, price);
  const texts = compareTexts(order, values);
  const changes = { ...numbers.changes, ...texts.changes };
  const summary = { ...numbers.summary, ...texts.summary };
  const reason = values.reason.trim();
  const error = errorOf(price, reason);
  const hasChange = Object.keys(changes).length > 0;
  const input = hasChange && error === undefined ? { reason, changes } : undefined;
  return { summary, input, error, hasChange };
}

/** Turns what the stock dialogs collected (text) into API bodies, or says which field is wrong. Pure, so it is unit-tested. */
import {
  type CreateStockItemInput,
  type CreateStockMovementInput,
  type StockKind,
  type StockUnit,
} from "@tafsila/schemas";
import { parseScaledNumber } from "@tafsila/utils";

/** Why a field is wrong; the dialog shows `errors.<code>`. */
export type FieldProblem = "required" | "invalid";

/** The result of checking a form: the body, or one problem per wrong field. */
export type Built<Body, Field extends string> =
  | { readonly ok: true; readonly body: Body }
  | { readonly ok: false; readonly errors: Partial<Record<Field, FieldProblem>> };

/** What the add-item dialog collects. */
export interface ItemValues {
  readonly kind: StockKind;
  readonly name: string;
  readonly colour: string;
  readonly unit: StockUnit;
  readonly width: string;
  readonly cost: string;
  readonly location: string;
  readonly lowAt: string;
}

/** Fields of the add-item dialog that can be wrong. */
export type ItemField = "name" | "width" | "cost" | "lowAt";

/** What a movement dialog collects. */
export interface MovementValues {
  readonly quantity: string;
  readonly cost: string;
  readonly note: string;
  readonly orderId: string;
}

/** Fields of a movement dialog that can be wrong. */
export type MovementField = "quantity" | "cost" | "note" | "orderId";

/**
 * Decimals a quantity of this unit keeps: metres have two (stored as centimetres), pieces none.
 *
 * @param unit - How the item is counted.
 * @returns 2 for cloth, 0 for pieces.
 */
function decimalsOf(unit: StockUnit): 0 | 2 {
  return unit === "cm" ? 2 : 0;
}

/**
 * Reads an optional number: empty is fine and means "not given".
 *
 * @param text - What was typed.
 * @param decimals - Digits kept after the point.
 * @returns undefined when empty, null when wrong, else the scaled number.
 */
function optional(text: string, decimals: 0 | 2): number | undefined | null {
  return text.trim() === "" ? undefined : parseScaledNumber(text, decimals);
}

/**
 * Checks the add-item form. Width is whole centimetres; cost is pounds per metre or piece; the low level is in metres
 * or pieces.
 *
 * @param values - The form.
 * @returns The create body, or the wrong fields.
 */
export function buildItem(values: ItemValues): Built<CreateStockItemInput, ItemField> {
  const errors: Partial<Record<ItemField, FieldProblem>> = {};
  if (values.name.trim() === "") errors.name = "required";
  const width = optional(values.width, 0);
  const cost = optional(values.cost, 2);
  const lowAt = optional(values.lowAt, decimalsOf(values.unit));
  if (width === null || width === 0) errors.width = "invalid";
  if (cost === null) errors.cost = "invalid";
  if (lowAt === null) errors.lowAt = "invalid";
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  /**
   * Trims a text field; empty becomes "not given".
   *
   * @param value - What was typed.
   * @returns The text, or undefined.
   */
  const text = (value: string): string | undefined => (value.trim() === "" ? undefined : value.trim());
  return {
    ok: true,
    body: {
      kind: values.kind,
      name: values.name.trim(),
      unit: values.unit,
      colour: text(values.colour),
      location: text(values.location),
      widthCm: width ?? undefined,
      costPiastres: cost ?? undefined,
      lowAt: lowAt ?? undefined,
    },
  };
}

/**
 * Reads a signed quantity for an adjustment: a leading minus takes stock off.
 *
 * @param text - What was typed, such as "-0.5".
 * @param unit - How the item is counted.
 * @returns The signed stored quantity, or null when wrong or zero.
 */
function signedQuantity(text: string, unit: StockUnit): number | null {
  const trimmed = text.trim();
  const negative = /^[-\u2212]/.test(trimmed);
  const amount = parseScaledNumber(negative ? trimmed.slice(1) : trimmed, decimalsOf(unit));
  if (amount === null || amount === 0) return null;
  return negative ? -amount : amount;
}

/**
 * Finds the wrong fields of a movement form.
 *
 * @param kind - What the movement does.
 * @param values - The form.
 * @param read - What was read from the text: the quantity and the cost (null means wrong).
 * @param orderRequired - True when a use must name an order.
 * @returns One problem per wrong field.
 */
function movementErrors(
  kind: CreateStockMovementInput["kind"],
  values: MovementValues,
  read: { readonly quantity: number | null; readonly cost: number | undefined | null },
  orderRequired: boolean,
): Partial<Record<MovementField, FieldProblem>> {
  const errors: Partial<Record<MovementField, FieldProblem>> = {};
  if (read.quantity === null) errors.quantity = values.quantity.trim() === "" ? "required" : "invalid";
  if (read.cost === null) errors.cost = "invalid";
  if (kind === "adjust" && values.note.trim() === "") errors.note = "required";
  if (kind === "use" && orderRequired && values.orderId === "") errors.orderId = "required";
  return errors;
}

/**
 * Checks a movement form. A purchase and a use send a positive quantity (the API signs a use); an adjustment is signed
 * and needs a note; a use on an order needs the order.
 *
 * @param kind - What the movement does.
 * @param unit - How the item is counted.
 * @param values - The form.
 * @param orderRequired - True when a use must name an order.
 * @returns The movement body, or the wrong fields.
 */
export function buildMovement(
  kind: CreateStockMovementInput["kind"],
  unit: StockUnit,
  values: MovementValues,
  orderRequired: boolean,
): Built<CreateStockMovementInput, MovementField> {
  const quantity =
    kind === "adjust"
      ? signedQuantity(values.quantity, unit)
      : parseScaledNumber(values.quantity, decimalsOf(unit));
  const cost = kind === "purchase" ? optional(values.cost, 2) : undefined;
  const errors = movementErrors(kind, values, { quantity, cost }, orderRequired);
  if (Object.keys(errors).length > 0 || quantity === null) return { ok: false, errors };
  const note = values.note.trim();
  return {
    ok: true,
    body: {
      kind,
      quantity,
      costPiastres: cost ?? undefined,
      orderId: kind === "use" && values.orderId !== "" ? values.orderId : undefined,
      note: note === "" ? undefined : note,
    },
  };
}

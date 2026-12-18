/** Pure rules of the accept form: what the owner types (pounds as text) becomes the API body, or a problem per field. */
import type { AcceptRequestInput } from "@tafsila/schemas";
import { parsePiastres } from "@/entities/order";

/** What the form keeps: every field as typed. */
export interface AcceptValues {
  /** Price in pounds. */
  readonly price: string;
  /** Deposit received in pounds; empty means none. */
  readonly deposit: string;
  /** Due date as `YYYY-MM-DD`; empty means the date the client asked for. */
  readonly dueDate: string;
}

/** The fields that can have a problem. */
export type AcceptField = "price" | "deposit";

/** Why a field is refused. */
export type AcceptProblem = "required" | "invalid" | "tooHigh";

/** The empty form. */
export const EMPTY_ACCEPT: AcceptValues = { price: "", deposit: "", dueDate: "" };

/**
 * Finds the problem of each field.
 *
 * @param values - The fields as typed.
 * @param price - The price in piastres, or null when not valid.
 * @param deposit - The deposit in piastres, or null when not valid.
 * @returns The problems, empty when none.
 */
function problemsOf(
  values: AcceptValues,
  price: number | null,
  deposit: number | null,
): Partial<Record<AcceptField, AcceptProblem>> {
  const problems: Partial<Record<AcceptField, AcceptProblem>> = {};
  if (values.price.trim() === "") problems.price = "required";
  else if (price === null) problems.price = "invalid";
  if (deposit === null) problems.deposit = "invalid";
  else if (price !== null && deposit > price) problems.deposit = "tooHigh";
  return problems;
}

/**
 * Checks the form and builds the request body.
 *
 * @param values - The fields as typed.
 * @returns The body, or the problem of each wrong field.
 */
export function checkAccept(
  values: AcceptValues,
):
  | { readonly input: AcceptRequestInput }
  | { readonly problems: Partial<Record<AcceptField, AcceptProblem>> } {
  const price = values.price.trim() === "" ? null : parsePiastres(values.price);
  const deposit = parsePiastres(values.deposit);
  const problems = problemsOf(values, price, deposit);
  if (Object.keys(problems).length > 0 || price === null || deposit === null) return { problems };
  return {
    input: {
      pricePiastres: price,
      ...(deposit > 0 ? { depositPaidPiastres: deposit } : {}),
      ...(values.dueDate ? { dueDate: values.dueDate } : {}),
    },
  };
}

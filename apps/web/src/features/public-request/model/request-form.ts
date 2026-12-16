/** Turns what the public request form collected (text and files) into the API body, or says which field is wrong. Pure, so it is unit-tested. */
import { MAX_REQUEST_NOTE, MAX_REQUEST_PHOTOS, type CreateIncomingRequestInput } from "@tafsila/schemas";
import { parseScaledNumber } from "@tafsila/utils";

/** What the form collects, all as typed (measurements in centimetres). */
export interface RequestValues {
  readonly name: string;
  readonly phone: string;
  readonly piece: string;
  readonly note: string;
  readonly neededBy: string;
  readonly bust: string;
  readonly waist: string;
  readonly hip: string;
  readonly length: string;
  /** The honeypot: hidden from people, so only a bot fills it. */
  readonly website: string;
}

/** A form with nothing typed. */
export const EMPTY_REQUEST: RequestValues = {
  name: "",
  phone: "",
  piece: "",
  note: "",
  neededBy: "",
  bust: "",
  waist: "",
  hip: "",
  length: "",
  website: "",
};

/** Fields that can be wrong. */
export type RequestField =
  "name" | "phone" | "piece" | "note" | "neededBy" | "bust" | "waist" | "hip" | "length";

/** Why a field is wrong; the form shows `errors.<code>`. */
export type RequestProblem = "required" | "invalid" | "tooLong";

/** The result of checking the form: the body, or one problem per wrong field. */
export type BuiltRequest =
  | { readonly ok: true; readonly body: Omit<CreateIncomingRequestInput, "photos"> }
  | { readonly ok: false; readonly errors: Partial<Record<RequestField, RequestProblem>> };

/** Millimetres in a centimetre, and the plausible range of one measurement in centimetres. */
const MM_PER_CM = 10;
const CM_HUNDREDTHS_PER_MM = 10;
const MIN_CM = 5;
const MAX_CM = 250;
/** Fewest digits a phone number can have. */
const MIN_PHONE_DIGITS = 7;
/** Measurements the form asks for, in the order it shows them. */
export const MEASUREMENT_FIELDS = ["bust", "waist", "hip", "length"] as const;

/**
 * Reads one optional measurement typed in centimetres.
 *
 * @param text - What was typed.
 * @returns undefined when empty, null when wrong or out of range, else millimetres.
 */
function readMillimetres(text: string): number | undefined | null {
  if (text.trim() === "") return undefined;
  const hundredths = parseScaledNumber(text, 2);
  if (hundredths === null) return null;
  const mm = Math.round(hundredths / CM_HUNDREDTHS_PER_MM);
  return mm >= MIN_CM * MM_PER_CM && mm <= MAX_CM * MM_PER_CM ? mm : null;
}

/**
 * Finds what is wrong with the text fields.
 *
 * @param values - The form.
 * @returns One problem per wrong field.
 */
function textProblems(values: RequestValues): Partial<Record<RequestField, RequestProblem>> {
  const errors: Partial<Record<RequestField, RequestProblem>> = {};
  if (values.name.trim() === "") errors.name = "required";
  if (values.piece.trim() === "") errors.piece = "required";
  if (values.phone.trim() === "") errors.phone = "required";
  else if (values.phone.replaceAll(/\D/g, "").length < MIN_PHONE_DIGITS) errors.phone = "invalid";
  if (values.note.trim().length > MAX_REQUEST_NOTE) errors.note = "tooLong";
  if (values.neededBy !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(values.neededBy)) errors.neededBy = "invalid";
  return errors;
}

/**
 * Checks the form. The server checks everything again; this only saves a trip for the obvious mistakes.
 *
 * @param values - The form.
 * @returns The request body without photos, or the wrong fields.
 */
export function buildRequest(values: RequestValues): BuiltRequest {
  const errors = textProblems(values);
  const measured = Object.fromEntries(
    MEASUREMENT_FIELDS.map((field) => [field, readMillimetres(values[field])]),
  );
  for (const field of MEASUREMENT_FIELDS) if (measured[field] === null) errors[field] = "invalid";
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  const given = MEASUREMENT_FIELDS.flatMap((field) =>
    typeof measured[field] === "number" ? [[field, measured[field]] as const] : [],
  );
  return {
    ok: true,
    body: {
      name: values.name.trim(),
      phone: values.phone.trim(),
      piece: values.piece.trim(),
      note: values.note.trim() || undefined,
      neededBy: values.neededBy || undefined,
      measurements: given.length > 0 ? Object.fromEntries(given) : undefined,
      website: values.website || undefined,
    },
  };
}

/**
 * Adds chosen files to the ones already picked, up to the limit.
 *
 * @param current - Files picked so far.
 * @param added - Files just chosen.
 * @returns The new list, never longer than the limit.
 */
export function addPhotos(current: readonly File[], added: readonly File[]): File[] {
  return [...current, ...added].slice(0, MAX_REQUEST_PHOTOS);
}

/** What the form screen reads. */
export interface RequestFormState {
  readonly values: RequestValues;
  readonly photos: readonly File[];
  readonly errors: Partial<Record<RequestField, RequestProblem>>;
  /** A refusal or failure to show above the button, or null. */
  readonly problem: string | null;
  readonly pending: boolean;
  /** Set once the request arrived: how many photos did not upload. */
  readonly sent: { readonly photosFailed: number } | null;
  readonly edit: (patch: Partial<RequestValues>) => void;
  readonly pickPhotos: (files: readonly File[]) => void;
  readonly removePhoto: (index: number) => void;
  readonly submit: () => Promise<void>;
}

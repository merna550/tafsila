/** Pure model of the WhatsApp send dialog: who gets the message, which values are ready, and which message kinds can be written from them. */
import { ORDER_MESSAGE_KINDS, type OrderMessageInput } from "@tafsila/schemas";

/** A message kind the dialog offers. */
export type MessageKind = OrderMessageInput["kind"];

/** Prepared strings the templates need besides the client and the workshop; a missing one makes its kind unavailable. */
export interface TargetValues {
  /** Name of the order's stage ("sewing and cutting"). */
  readonly stage?: string;
  /** What the client still owes, formatted ("1,200 EGP"); absent when nothing is owed. */
  readonly remaining?: string;
  /** Day of the next appointment, formatted. */
  readonly date?: string;
  /** Time of the next appointment, formatted. */
  readonly time?: string;
  /** Receipt target only: the amount just received, formatted. Its presence makes the receipt the only kind offered. */
  readonly receiptAmount?: string;
  /** Receipt target only: the day it was received, formatted. */
  readonly receiptDate?: string;
  /** Receipt target only: what is still owed after it, formatted ("0 EGP" when paid in full). */
  readonly receiptRemaining?: string;
}

/** Who the message is for and what it is about; every value is already formatted by the caller. */
export interface WhatsAppTarget {
  /** The order the message is about, or null when no order is involved (nothing is recorded then). */
  readonly orderId: string | null;
  /** The client's full name. */
  readonly clientName: string;
  /** The client's phone in E.164, or null when unknown. */
  readonly phone: string | null;
  /** Short name of the piece ("Bridal dress"). */
  readonly piece: string;
  /** The values the kinds need. */
  readonly values: TargetValues;
}

/** The values each kind needs from {@link TargetValues}. */
const KIND_NEEDS: Readonly<Record<MessageKind, readonly (keyof TargetValues)[]>> = {
  stageUpdate: ["stage"],
  paymentReminder: ["remaining"],
  fittingAppointment: ["date", "time"],
  paymentReceipt: ["receiptAmount", "receiptDate", "receiptRemaining"],
};

/**
 * Says whether a kind can be written from a target.
 *
 * @param kind - The message kind.
 * @param values - The target's values.
 * @returns True when every value the kind needs is present.
 */
export function isKindAvailable(kind: MessageKind, values: TargetValues): boolean {
  return KIND_NEEDS[kind].every((name) => (values[name] ?? "").trim() !== "");
}

/**
 * Lists the kinds with whether each can be written now, in the display order. A receipt target (one that carries a received
 * amount) offers the receipt alone; every other target never offers it.
 *
 * @param values - The target's values.
 * @returns One entry per offered kind.
 */
export function kindOptions(values: TargetValues): { kind: MessageKind; available: boolean }[] {
  const receipt = (values.receiptAmount ?? "").trim() !== "";
  return ORDER_MESSAGE_KINDS.filter((kind) => (kind === "paymentReceipt") === receipt).map((kind) => ({
    kind,
    available: isKindAvailable(kind, values),
  }));
}

/**
 * The first available kind, or the first kind when none is.
 *
 * @param values - The target's values.
 * @returns The kind to select first.
 */
export function firstKind(values: TargetValues): MessageKind {
  const options = kindOptions(values);
  return (options.find((option) => option.available) ?? options[0])?.kind ?? ORDER_MESSAGE_KINDS[0];
}

/**
 * The first word of a name: messages greet the client by it ("Hello Nora").
 *
 * @param fullName - The client's full name.
 * @returns The first name, or the whole text when it has no space.
 */
export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}

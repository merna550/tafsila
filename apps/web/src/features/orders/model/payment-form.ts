/** Pure model of the record-payment form: the quick amounts, validation and the "paid in full" hint. */
import type { CreateOrderPaymentInput, OrderPaymentMethod } from "@tafsila/schemas";
import { parsePiastres, piastresToInput } from "@/entities/order";
import { balanceOf } from "./order-view";

/** The quick choices above the amount field. */
export const QUICK_AMOUNTS = ["all", "half", "other"] as const;

/** One quick choice. */
export type QuickAmount = (typeof QUICK_AMOUNTS)[number];

/** An order the form can take a payment for: the part of an order it needs. */
export interface PayableOrder {
  /** Order id. */
  readonly id: string;
  /** Client name, shown in the picker. */
  readonly clientName: string;
  /** Piece title, shown in the picker. */
  readonly title: string;
  /** Agreed price in piastres. */
  readonly pricePiastres: number;
  /** Already paid, in piastres. */
  readonly paidPiastres: number;
}

/**
 * The amount a quick choice stands for.
 *
 * @param kind - "all" is the whole balance, "half" half of it rounded down to a piastre, "other" nothing (the user types).
 * @param balance - What is still owed, in piastres.
 * @returns Piastres, or null for "other".
 */
export function quickAmount(kind: QuickAmount, balance: number): number | null {
  if (kind === "all") return balance;
  if (kind === "half") return Math.floor(balance / 2);
  return null;
}

/** What the form shows for the typed or chosen amount. */
export interface AmountState {
  /** The text in the field. */
  readonly text: string;
  /** The amount in piastres when it is a valid payment, else null. */
  readonly amount: number | null;
  /** True when something is typed that cannot be recorded (not a number, zero, or above the balance). */
  readonly invalid: boolean;
  /** True when recording it would settle the order. */
  readonly paidInFull: boolean;
}

/**
 * Works out the field text and its validity from the quick choice (or the typed text) and the order's balance.
 *
 * @param order - The order the payment is for.
 * @param quick - The chosen quick amount.
 * @param typed - The text typed while "other" is chosen.
 * @returns The amount state.
 */
export function amountState(order: PayableOrder, quick: QuickAmount, typed: string): AmountState {
  const balance = balanceOf(order);
  const chosen = quickAmount(quick, balance);
  const text = chosen === null ? typed : piastresToInput(chosen);
  const parsed = parsePiastres(text);
  const valid = parsed !== null && parsed > 0 && parsed <= balance;
  return {
    text,
    amount: valid ? parsed : null,
    invalid: text.trim() !== "" && !valid,
    paidInFull: valid && parsed === balance,
  };
}

/** What the dialog hands back when the user records: the order, the payment, and whether a receipt should be written after. */
export interface PaymentSubmission {
  /** The order the money is for. */
  readonly orderId: string;
  /** The payment to record. */
  readonly payment: CreateOrderPaymentInput;
  /** True when the user asked for a WhatsApp receipt. */
  readonly receipt: boolean;
}

/** The form's state and setters. */
export interface PaymentForm {
  /** The order chosen (the first one when none was chosen yet). */
  readonly order: PayableOrder;
  /** Chooses another order. */
  readonly setOrderId: (id: string) => void;
  /** The chosen quick amount. */
  readonly quick: QuickAmount;
  /** Chooses a quick amount. */
  readonly setQuick: (quick: QuickAmount) => void;
  /** Types an amount (switches to "other"). */
  readonly typeAmount: (text: string) => void;
  /** The amount field's text, the parsed amount and its validity. */
  readonly amount: AmountState;
  /** The method. */
  readonly method: OrderPaymentMethod;
  /** Chooses the method. */
  readonly setMethod: (method: OrderPaymentMethod) => void;
  /** The day received (`YYYY-MM-DD`), empty for today. */
  readonly paidOn: string;
  /** Sets the day. */
  readonly setPaidOn: (day: string) => void;
  /** Who received it, empty for the account name. */
  readonly receivedBy: string;
  /** Sets the receiver. */
  readonly setReceivedBy: (name: string) => void;
  /** Whether a receipt is asked for. */
  readonly receipt: boolean;
  /** Sets the receipt choice. */
  readonly setReceipt: (value: boolean) => void;
  /** The submission to hand over, or null while the form cannot be recorded. */
  readonly submission: PaymentSubmission | null;
}

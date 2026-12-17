"use client";
/** Hook behind the record-payment dialog: the order, the quick amount, the typed amount, method, date, receiver and receipt choice. */
import type { CreateOrderPaymentInput, OrderPaymentMethod } from "@tafsila/schemas";
import { useState } from "react";
import { amountState, type AmountState, type PayableOrder, type QuickAmount } from "../model/payment-form";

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

/**
 * Keeps the record-payment form: it starts on the first order with "full remaining" chosen, cash, today.
 *
 * @param orders - The orders a payment can be recorded on (at least one).
 * @param initialOrderId - The order to start on; defaults to the first.
 * @returns The state, setters and the ready submission.
 */
export function usePaymentForm(orders: readonly PayableOrder[], initialOrderId?: string): PaymentForm {
  const [orderId, setOrderId] = useState(initialOrderId ?? "");
  const [quick, setQuick] = useState<QuickAmount>("all");
  const [typed, setTyped] = useState("");
  const [method, setMethod] = useState<OrderPaymentMethod>("cash");
  const [paidOn, setPaidOn] = useState("");
  const [receivedBy, setReceivedBy] = useState("");
  const [receipt, setReceipt] = useState(false);
  const order = orders.find((candidate) => candidate.id === orderId) ?? orders[0];
  if (!order) throw new Error("usePaymentForm needs at least one order");
  const amount = amountState(order, quick, typed);
  const who = receivedBy.trim();
  const submission: PaymentSubmission | null =
    amount.amount === null
      ? null
      : {
          orderId: order.id,
          receipt,
          payment: {
            amountPiastres: amount.amount,
            method,
            ...(paidOn === "" ? {} : { paidOn }),
            ...(who === "" ? {} : { receivedBy: who }),
          },
        };
  return {
    order,
    setOrderId,
    quick,
    setQuick,
    typeAmount: (text) => {
      setQuick("other");
      setTyped(text);
    },
    amount,
    method,
    setMethod,
    paidOn,
    setPaidOn,
    receivedBy,
    setReceivedBy,
    receipt,
    setReceipt,
    submission,
  };
}

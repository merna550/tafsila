"use client";
/** Hook behind the record-payment dialog: the order, the quick amount, the typed amount, method, date, receiver and receipt choice. */
import type { OrderPaymentMethod } from "@tafsila/schemas";
import { useState } from "react";
import {
  amountState,
  type PayableOrder,
  type PaymentForm,
  type PaymentSubmission,
  type QuickAmount,
} from "../model/payment-form";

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

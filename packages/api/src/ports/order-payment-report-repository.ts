/** Order payment report port: read-only views over the payments ledger and the orders. Every method acts for `ctx` only (RLS in the database). */
import type { OrderPaymentMethod, PaymentListQuery } from "@tafsila/schemas";
import type { AuthContext } from "./token-verifier";

/** A live payment with what the payments page shows about its order and client. */
export interface PaymentReportRow {
  readonly id: string;
  readonly orderId: string;
  readonly orderNumber: number;
  readonly orderTitle: string;
  readonly clientId: string;
  readonly clientName: string;
  readonly amountPiastres: number;
  readonly method: OrderPaymentMethod;
  readonly paidOn: string;
  readonly receivedBy: string;
  readonly note: string | null;
  readonly createdAt: string;
  /** The order's price when the report is read. */
  readonly orderPricePiastres: number;
  /** Sum of the live payments of the same order recorded before this one. */
  readonly priorPaidPiastres: number;
}

/** Live payments of one day and method, summed. */
export interface CollectedRow {
  readonly paidOn: string;
  readonly method: OrderPaymentMethod;
  readonly amountPiastres: number;
  readonly count: number;
}

/** An order with a remainder, with the fields the late rule reads. */
export interface OpenOrderRow {
  readonly id: string;
  readonly number: number;
  readonly title: string;
  readonly clientId: string;
  readonly clientName: string;
  readonly stage: string;
  readonly dueDate: string | null;
  readonly remainingPiastres: number;
}

/** Reads payments and balances of the caller's workshop. Voided payments never appear. */
export interface OrderPaymentReportRepository {
  /**
   * One page of live payments, newest first (by paid day, then record time).
   *
   * @param ctx - Verified caller.
   * @param query - Period, method, text and paging.
   * @returns The rows of the page and how many rows match before paging.
   */
  listPayments(
    ctx: AuthContext,
    query: PaymentListQuery,
  ): Promise<{ rows: PaymentReportRow[]; total: number }>;
  /**
   * Live payments paid between two Cairo days, summed per day and method.
   *
   * @param ctx - Verified caller.
   * @param from - First day, inclusive.
   * @param to - Last day, inclusive.
   * @returns The sums, in no particular order.
   */
  collected(ctx: AuthContext, from: string, to: string): Promise<CollectedRow[]>;
  /**
   * Every order with a remainder above zero (the price minus its live payments), whatever its stage.
   *
   * @param ctx - Verified caller.
   * @returns The orders, in no particular order.
   */
  openOrders(ctx: AuthContext): Promise<OpenOrderRow[]>;
}

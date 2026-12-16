/** Order payment repository port: the ledger of what clients paid. Every method acts for `ctx` only (RLS in the database). */
import type { CreateOrderPaymentInput, OrderPayment } from "@tafsila/schemas";
import type { AuthContext } from "./token-verifier";

/** A new payment with every default already filled in by the service. */
export type NewOrderPayment = Required<Omit<CreateOrderPaymentInput, "note">> & {
  readonly note: string | null;
};

/** Stores and reads payments of the caller's orders. Another user's payment behaves as if it did not exist. */
export interface OrderPaymentRepository {
  /**
   * Adds a payment to one of the caller's orders and writes a `payment` event. The database keeps the order's paid
   * total in step in the same transaction and refuses a total above the price even when payments arrive in parallel.
   *
   * @param ctx - Verified caller.
   * @param orderId - Order id; the service has already checked it is the caller's.
   * @param input - Validated payment.
   * @returns The stored payment.
   * @throws {AppError} ORDER_PAID_TOO_HIGH when the live payments would pass the price.
   */
  create(ctx: AuthContext, orderId: string, input: NewOrderPayment): Promise<OrderPayment>;
  /**
   * Lists the payments of one order, oldest first, voided ones included.
   *
   * @param ctx - Verified caller.
   * @param orderId - Order id.
   * @returns The payments.
   */
  list(ctx: AuthContext, orderId: string): Promise<OrderPayment[]>;
  /**
   * Voids a live payment with a reason and writes a `payment_void` event; the order's paid total drops.
   *
   * @param ctx - Verified caller.
   * @param id - Payment id.
   * @param reason - Why the payment is voided.
   * @returns The voided payment, or undefined when missing or not the caller's.
   * @throws {AppError} ORDER_PAYMENT_VOIDED when it was already voided.
   */
  void(ctx: AuthContext, id: string, reason: string): Promise<OrderPayment | undefined>;
}

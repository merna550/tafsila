/** Use cases for order payments (FR-WS-08, FR-ORD-04): record a payment, list the ledger and void a mistake. */
import type { CreateOrderPaymentInput, OrderPayment, VoidOrderPaymentInput } from "@tafsila/schemas";
import { cairoDay } from "../domain/cairo-day";
import { DEFAULT_RECEIVER } from "../domain/order-deposit";
import { AppError, NotFoundError } from "../domain/errors";
import type { NewOrderPayment, OrderPaymentRepository } from "../ports/order-payment-repository";
import type { OrderRepository } from "../ports/order-repository";
import type { ProfileRepository } from "../ports/profile-repository";
import type { AuthContext } from "../ports/token-verifier";

/** Ports the payment use cases need. */
export interface OrderPaymentDeps {
  readonly orders: OrderRepository;
  readonly orderPayments: OrderPaymentRepository;
  readonly profiles: ProfileRepository;
}

/**
 * Fills the defaults of a payment: the date is today in Cairo, the receiver is the account name.
 *
 * @param deps - Profile repository.
 * @param ctx - Verified caller.
 * @param input - Validated payment.
 * @returns The payment ready to store.
 * @throws {AppError} PAYMENT_DATE_IN_FUTURE.
 */
async function withDefaults(
  deps: Pick<OrderPaymentDeps, "profiles">,
  ctx: AuthContext,
  input: CreateOrderPaymentInput,
): Promise<NewOrderPayment> {
  const today = cairoDay(new Date());
  if (input.paidOn !== undefined && input.paidOn > today) throw new AppError("PAYMENT_DATE_IN_FUTURE");
  const profile = input.receivedBy ? undefined : await deps.profiles.get(ctx);
  return {
    amountPiastres: input.amountPiastres,
    method: input.method,
    paidOn: input.paidOn ?? today,
    receivedBy: input.receivedBy ?? (profile?.name || DEFAULT_RECEIVER),
    note: input.note ?? null,
  };
}

/**
 * Records a payment on one of the caller's orders. The date defaults to today in Cairo and the receiver to the
 * account name; a total above the price is refused (the database refuses it again under parallel requests).
 *
 * @param deps - Order, payment and profile repositories.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @param input - Validated payment.
 * @returns The stored payment.
 * @throws {NotFoundError} When the order is missing or not the caller's.
 * @throws {AppError} PAYMENT_DATE_IN_FUTURE, or ORDER_PAID_TOO_HIGH when the payment passes the remaining amount.
 */
export async function recordOrderPayment(
  deps: OrderPaymentDeps,
  ctx: AuthContext,
  orderId: string,
  input: CreateOrderPaymentInput,
): Promise<OrderPayment> {
  const order = await deps.orders.get(ctx, orderId);
  if (!order) throw new NotFoundError("order");
  const payment = await withDefaults(deps, ctx, input);
  if (payment.amountPiastres > order.pricePiastres - order.paidPiastres) {
    throw new AppError("ORDER_PAID_TOO_HIGH");
  }
  return deps.orderPayments.create(ctx, orderId, payment);
}

/**
 * Lists the payments of an order, oldest first, voided ones included.
 *
 * @param deps - Order and payment repositories.
 * @param ctx - Verified caller.
 * @param orderId - Order id.
 * @returns The payments.
 * @throws {NotFoundError} When the order is missing or not the caller's.
 */
export async function listOrderPayments(
  deps: Pick<OrderPaymentDeps, "orders" | "orderPayments">,
  ctx: AuthContext,
  orderId: string,
): Promise<OrderPayment[]> {
  if (!(await deps.orders.get(ctx, orderId))) throw new NotFoundError("order");
  return deps.orderPayments.list(ctx, orderId);
}

/**
 * Voids a live payment with a reason; the order's paid amount drops by it.
 *
 * @param deps - Payment repository.
 * @param ctx - Verified caller.
 * @param id - Payment id.
 * @param input - The reason.
 * @returns The voided payment.
 * @throws {AppError} ORDER_PAYMENT_NOT_FOUND when missing or not the caller's; ORDER_PAYMENT_VOIDED when already voided.
 */
export async function voidOrderPayment(
  deps: Pick<OrderPaymentDeps, "orderPayments">,
  ctx: AuthContext,
  id: string,
  input: VoidOrderPaymentInput,
): Promise<OrderPayment> {
  const voided = await deps.orderPayments.void(ctx, id, input.reason);
  if (!voided) throw new AppError("ORDER_PAYMENT_NOT_FOUND");
  return voided;
}

/** In-memory order payment repository for tests and `pnpm api:test`; totals, voids and history behave like the database. */
import type { OrderPayment } from "@tafsila/schemas";
import { AppError } from "../../domain/errors";
import type { OrderPaymentRepository } from "../../ports/order-payment-repository";
import type { MemoryOptions, MemoryStore, OrderPaymentRow } from "./memory-store";
import { livePaymentsTotal, paymentEventRow } from "./order-rows";

/**
 * Drops the owner of a stored payment.
 *
 * @param row - Stored payment.
 * @returns The public payment.
 */
function toPayment(row: OrderPaymentRow): OrderPayment {
  return {
    id: row.id,
    orderId: row.orderId,
    amountPiastres: row.amountPiastres,
    method: row.method,
    paidOn: row.paidOn,
    receivedBy: row.receivedBy,
    note: row.note,
    voidedAt: row.voidedAt,
    voidReason: row.voidReason,
    createdAt: row.createdAt,
  };
}

/**
 * Creates the in-memory order payment repository.
 *
 * @param store - Shared fake database.
 * @param options - Time and id sources.
 * @returns An OrderPaymentRepository.
 */
export function createMemoryOrderPaymentRepository(
  store: MemoryStore,
  options: MemoryOptions = {},
): OrderPaymentRepository {
  const now = options.now ?? (() => new Date());
  const newId = options.newId ?? (() => crypto.randomUUID());
  /**
   * Stores the order's paid amount as the sum of its live payments, refusing a sum above the price.
   *
   * @param orderId - Order id.
   * @throws {AppError} ORDER_PAID_TOO_HIGH.
   */
  const syncPaid = (orderId: string) => {
    const order = store.orders.find((row) => row.id === orderId);
    if (!order) return;
    const total = livePaymentsTotal(store, orderId);
    if (total > order.pricePiastres) throw new AppError("ORDER_PAID_TOO_HIGH");
    store.orders = store.orders.map((row) =>
      row === order ? { ...row, paidPiastres: total, updatedAt: now().toISOString() } : row,
    );
  };
  /**
   * Replaces a stored payment.
   *
   * @param row - The payment as it was.
   * @param next - The payment as it is now.
   */
  const replace = (row: OrderPaymentRow, next: OrderPaymentRow) => {
    store.orderPayments = store.orderPayments.map((existing) => (existing === row ? next : existing));
  };
  return {
    create(ctx, orderId, input) {
      const row: OrderPaymentRow = {
        id: newId(),
        orderId,
        ownerId: ctx.userId,
        ...input,
        voidedAt: null,
        voidReason: null,
        createdAt: now().toISOString(),
      };
      store.orderPayments.push(row);
      try {
        syncPaid(orderId);
      } catch (error) {
        store.orderPayments = store.orderPayments.filter((existing) => existing !== row);
        throw error;
      }
      store.orderEvents.push(paymentEventRow(row, { id: newId(), actorId: ctx.userId, at: row.createdAt }));
      return Promise.resolve(toPayment(row));
    },
    list(ctx, orderId) {
      return Promise.resolve(
        store.orderPayments
          .filter((row) => row.orderId === orderId && row.ownerId === ctx.userId)
          .map(toPayment),
      );
    },
    void(ctx, id, reason) {
      const row = store.orderPayments.find((r) => r.id === id && r.ownerId === ctx.userId);
      if (!row) return Promise.resolve(undefined);
      if (row.voidedAt !== null) return Promise.reject(new AppError("ORDER_PAYMENT_VOIDED"));
      const at = now().toISOString();
      const next: OrderPaymentRow = { ...row, voidedAt: at, voidReason: reason };
      replace(row, next);
      syncPaid(row.orderId);
      store.orderEvents.push(paymentEventRow(next, { id: newId(), actorId: ctx.userId, at }));
      return Promise.resolve(toPayment(next));
    },
  };
}

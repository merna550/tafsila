/** Drizzle order payment repository: every query runs as the user through withUser, so RLS decides what is visible. */
import type { OrderPayment } from "@tafsila/schemas";
import { asc, eq } from "drizzle-orm";
import { AppError } from "../../domain/errors";
import type { OrderPaymentRepository } from "../../ports/order-payment-repository";
import { orderPayments } from "./order-payments-schema";
import { sqlState } from "./sql-state";
import type { WithUser } from "./with-user";

/** SQLSTATE the `sync_order_paid` trigger raises when the live payments would pass the price. */
const CHECK_VIOLATION = "23514";
/** SQLSTATE the `guard_payment_void` trigger raises when a payment is voided twice. */
const INSUFFICIENT_PRIVILEGE = "42501";

/**
 * Maps a row to the API shape.
 *
 * @param row - Database row.
 * @returns The payment with ISO timestamps.
 */
function toPayment(row: typeof orderPayments.$inferSelect): OrderPayment {
  return {
    id: row.id,
    orderId: row.orderId,
    amountPiastres: row.amountPiastres,
    method: row.method,
    paidOn: row.paidOn,
    receivedBy: row.receivedBy,
    note: row.note,
    voidedAt: row.voidedAt?.toISOString() ?? null,
    voidReason: row.voidReason,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Reads the message of a thrown value.
 *
 * @param value - Thrown value or its cause.
 * @returns The message, or an empty text.
 */
function messageOf(value: unknown): string {
  const message = (value as { message?: unknown } | undefined)?.message;
  return typeof message === "string" ? message : "";
}

/**
 * Turns the refusals of the payment triggers into domain errors.
 *
 * @param error - What the driver threw.
 * @returns The domain error, or the original error when it is not one of the triggers'.
 */
function mapTriggerError(error: unknown): unknown {
  const state = sqlState(error);
  const text = messageOf(error) + messageOf((error as { cause?: unknown }).cause);
  if (state === CHECK_VIOLATION && text.includes("ORDER_PAID_TOO_HIGH"))
    return new AppError("ORDER_PAID_TOO_HIGH");
  if (state === INSUFFICIENT_PRIVILEGE && text.includes("ORDER_PAYMENT_VOIDED")) {
    return new AppError("ORDER_PAYMENT_VOIDED");
  }
  return error;
}

/**
 * Runs a write and maps the trigger refusals.
 *
 * @param run - The write.
 * @returns Its result.
 */
async function mapped<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw mapTriggerError(error);
  }
}

/**
 * Creates the Drizzle order payment repository.
 *
 * @param withUser - Transaction runner that applies the user's RLS.
 * @returns An OrderPaymentRepository.
 */
export function createOrderPaymentRepository(withUser: WithUser): OrderPaymentRepository {
  return {
    create: (ctx, orderId, input) =>
      mapped(() =>
        withUser(ctx, async (tx) => {
          const [row] = await tx
            .insert(orderPayments)
            .values({ ...input, orderId, ownerId: ctx.userId })
            .returning();
          if (!row) throw new Error("insert returned no row");
          return toPayment(row);
        }),
      ),
    list: (ctx, orderId) =>
      withUser(ctx, async (tx) => {
        const rows = await tx
          .select()
          .from(orderPayments)
          .where(eq(orderPayments.orderId, orderId))
          .orderBy(asc(orderPayments.createdAt), asc(orderPayments.id));
        return rows.map(toPayment);
      }),
    void: (ctx, id, reason) =>
      mapped(() =>
        withUser(ctx, async (tx) => {
          const [current] = await tx.select().from(orderPayments).where(eq(orderPayments.id, id));
          if (!current) return undefined;
          if (current.voidedAt !== null) throw new AppError("ORDER_PAYMENT_VOIDED");
          const [row] = await tx
            .update(orderPayments)
            .set({ voidReason: reason, voidedAt: new Date() })
            .where(eq(orderPayments.id, id))
            .returning();
          return row ? toPayment(row) : undefined;
        }),
      ),
  };
}

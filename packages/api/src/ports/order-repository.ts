/** Order repository port: stores the signed-in user's orders. Every method acts for `ctx` only (RLS in the database). */
import type {
  CreateOrderInput,
  ListOrdersQuery,
  Order,
  OrderEvent,
  OrderMessageInput,
  OrderStage,
  Page,
  UpdateOrderInput,
} from "@tafsila/schemas";
import type { AuthContext } from "./token-verifier";

/** What an order edit may change: every editable field and the stage, never the paid amount (payments own it). */
export type OrderPatch = Omit<UpdateOrderInput, "paidPiastres"> & { stage?: OrderStage };

/** Stores and reads the caller's orders. Another user's row behaves as if it did not exist. */
export interface OrderRepository {
  /**
   * Creates an order owned by the caller. The service has already checked that the client is the caller's.
   *
   * @param ctx - Verified caller.
   * @param input - Validated fields.
   * @returns The stored order.
   */
  create(ctx: AuthContext, input: CreateOrderInput): Promise<Order>;
  /**
   * Lists the caller's orders, newest first (soonest appointment first with `appointmentOn`), optionally of one
   * stage or client, matching `q` in the title, the client's name or the order number, or with an appointment on
   * one Cairo day.
   *
   * @param ctx - Verified caller.
   * @param query - Filters and paging.
   * @returns One page with the total.
   */
  list(ctx: AuthContext, query: ListOrdersQuery): Promise<Page<Order>>;
  /**
   * Reads one order.
   *
   * @param ctx - Verified caller.
   * @param id - Order id.
   * @returns The order, or undefined when missing or not the caller's.
   */
  get(ctx: AuthContext, id: string): Promise<Order | undefined>;
  /**
   * Changes fields of an order and stamps `updatedAt`.
   *
   * @param ctx - Verified caller.
   * @param id - Order id.
   * @param patch - Fields to change.
   * @returns The updated order, or undefined when missing or not the caller's.
   */
  update(ctx: AuthContext, id: string, patch: OrderPatch): Promise<Order | undefined>;
  /**
   * Deletes an order.
   *
   * @param ctx - Verified caller.
   * @param id - Order id.
   * @returns True when a row was deleted.
   */
  remove(ctx: AuthContext, id: string): Promise<boolean>;
  /**
   * Lists the history of one order, oldest first. The caller must have read the order first (a foreign order has no
   * visible events anyway).
   *
   * @param ctx - Verified caller.
   * @param orderId - Order id.
   * @returns The events.
   */
  listEvents(ctx: AuthContext, orderId: string): Promise<OrderEvent[]>;
  /**
   * Appends a `message` event (which template was opened in WhatsApp; never the text). The caller must have read the order first.
   *
   * @param ctx - Verified caller.
   * @param orderId - Order id.
   * @param kind - The message template.
   * @returns The new event.
   */
  recordMessage(ctx: AuthContext, orderId: string, kind: OrderMessageInput["kind"]): Promise<OrderEvent>;
}

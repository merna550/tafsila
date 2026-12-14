/** Use cases for orders (FR-ORD-01..05): create, list, read, edit, change stage and delete. Each takes only the ports it needs. */
import type {
  ChangeOrderStageInput,
  CreateOrderInput,
  ListOrdersQuery,
  Order,
  Page,
  UpdateOrderInput,
} from "@tafsila/schemas";
import { AppError, NotFoundError } from "../domain/errors";
import type { ClientRepository } from "../ports/client-repository";
import type { OrderRepository } from "../ports/order-repository";
import type { AuthContext } from "../ports/token-verifier";

/** Ports the order use cases need. */
export interface OrderDeps {
  readonly orders: OrderRepository;
  readonly clients: ClientRepository;
}

/**
 * Refuses a paid amount above the price.
 *
 * @param price - Price in piastres.
 * @param paid - Paid amount in piastres.
 * @throws {AppError} ORDER_PAID_TOO_HIGH.
 */
function assertPaidWithinPrice(price: number, paid: number): void {
  if (paid > price) throw new AppError("ORDER_PAID_TOO_HIGH");
}

/**
 * Creates an order for one of the caller's clients, starting at "waiting for deposit".
 *
 * @param deps - Order and client repositories.
 * @param ctx - Verified caller.
 * @param input - Validated fields.
 * @returns The stored order.
 * @throws {NotFoundError} When the client is missing or not the caller's.
 * @throws {AppError} ORDER_PAID_TOO_HIGH when paid is above the price.
 */
export async function createOrder(
  deps: OrderDeps,
  ctx: AuthContext,
  input: CreateOrderInput,
): Promise<Order> {
  assertPaidWithinPrice(input.pricePiastres, input.paidPiastres);
  if (!(await deps.clients.get(ctx, input.clientId))) throw new NotFoundError("client");
  return deps.orders.create(ctx, input);
}

/**
 * Lists the caller's orders.
 *
 * @param deps - Order repository.
 * @param ctx - Verified caller.
 * @param query - Filters and paging.
 * @returns One page.
 */
export function listOrders(
  deps: Pick<OrderDeps, "orders">,
  ctx: AuthContext,
  query: ListOrdersQuery,
): Promise<Page<Order>> {
  return deps.orders.list(ctx, query);
}

/**
 * Reads an order.
 *
 * @param deps - Order repository.
 * @param ctx - Verified caller.
 * @param id - Order id.
 * @returns The order.
 * @throws {NotFoundError} When missing or not the caller's.
 */
export async function getOrder(
  deps: Pick<OrderDeps, "orders">,
  ctx: AuthContext,
  id: string,
): Promise<Order> {
  const order = await deps.orders.get(ctx, id);
  if (!order) throw new NotFoundError("order");
  return order;
}

/**
 * Edits an order (title, price, paid amount, due date, notes), keeping paid within price.
 *
 * @param deps - Order repository.
 * @param ctx - Verified caller.
 * @param id - Order id.
 * @param patch - Fields to change.
 * @returns The updated order.
 * @throws {NotFoundError} When missing or not the caller's.
 * @throws {AppError} ORDER_PAID_TOO_HIGH when the result has paid above price.
 */
export async function updateOrder(
  deps: Pick<OrderDeps, "orders">,
  ctx: AuthContext,
  id: string,
  patch: UpdateOrderInput,
): Promise<Order> {
  const current = await getOrder(deps, ctx, id);
  assertPaidWithinPrice(
    patch.pricePiastres ?? current.pricePiastres,
    patch.paidPiastres ?? current.paidPiastres,
  );
  const updated = await deps.orders.update(ctx, id, patch);
  if (!updated) throw new NotFoundError("order");
  return updated;
}

/**
 * Moves an order to another stage (any stage, so a mistake can be undone).
 *
 * @param deps - Order repository.
 * @param ctx - Verified caller.
 * @param id - Order id.
 * @param input - The new stage.
 * @returns The updated order.
 * @throws {NotFoundError} When missing or not the caller's.
 */
export async function changeOrderStage(
  deps: Pick<OrderDeps, "orders">,
  ctx: AuthContext,
  id: string,
  input: ChangeOrderStageInput,
): Promise<Order> {
  const updated = await deps.orders.update(ctx, id, { stage: input.stage });
  if (!updated) throw new NotFoundError("order");
  return updated;
}

/**
 * Deletes an order.
 *
 * @param deps - Order repository.
 * @param ctx - Verified caller.
 * @param id - Order id.
 * @throws {NotFoundError} When missing or not the caller's.
 */
export async function deleteOrder(
  deps: Pick<OrderDeps, "orders">,
  ctx: AuthContext,
  id: string,
): Promise<void> {
  if (!(await deps.orders.remove(ctx, id))) throw new NotFoundError("order");
}

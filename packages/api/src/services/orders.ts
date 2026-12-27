/** Use cases for orders (FR-ORD-01..05): create, list, read, edit, change stage and delete. Each takes only the ports it needs. */
import type {
  ChangeOrderStageInput,
  CreateOrderInput,
  ListOrdersQuery,
  Order,
  OrderEvent,
  OrderMessageInput,
  Page,
  UpdateOrderInput,
} from "@tafsila/schemas";
import { assertNoLockedChange } from "../domain/change-request-guard";
import { AppError, NotFoundError, ValidationError } from "../domain/errors";
import { withStockLinks } from "../domain/order-stock-link";
import type { ClientRepository } from "../ports/client-repository";
import type { DesignRepository } from "../ports/design-repository";
import type { MeasurementSetRepository } from "../ports/measurement-set-repository";
import type { PatternVersionRepository } from "../ports/pattern-version-repository";
import type { OrderRepository } from "../ports/order-repository";
import type { PhotoStorage } from "../ports/photo-storage";
import type { StockRepository } from "../ports/stock-repository";
import type { AuthContext } from "../ports/token-verifier";
import { assertStockItemUsable } from "./order-stock-items";

/** Ports the order use cases need. */
export interface OrderDeps {
  readonly orders: OrderRepository;
  readonly clients: ClientRepository;
  readonly designs: DesignRepository;
  readonly versions: PatternVersionRepository;
  readonly measurementSets: MeasurementSetRepository;
  readonly stock: StockRepository;
}

/** Fields of an order that link it to a design, a pattern version and a measurement set. */
interface OrderLinks {
  readonly designId?: string | null;
  readonly patternVersionId?: string | null;
  readonly measurementSetId?: string | null;
}

/**
 * Resolves a pattern version link: the version must be visible, and the design is taken from it.
 *
 * @param deps - Repositories used for the visibility checks.
 * @param ctx - Verified caller.
 * @param links - The link fields of the request (`patternVersionId` is set).
 * @returns The design the version belongs to.
 * @throws {NotFoundError} When the version is missing or not the caller's.
 * @throws {ValidationError} When a different design was sent.
 */
async function designOfVersion(
  deps: Pick<OrderDeps, "versions">,
  ctx: AuthContext,
  links: OrderLinks & { readonly patternVersionId: string },
): Promise<string> {
  const version = await deps.versions.get(ctx, links.patternVersionId);
  if (!version) throw new NotFoundError("pattern version");
  if (links.designId && links.designId !== version.designId) {
    throw new ValidationError({ designId: "The design is not the one of this pattern version" });
  }
  return version.designId;
}

/**
 * Checks that a measurement set is visible and belongs to the order's client (or to no client).
 *
 * @param deps - Measurement set repository.
 * @param ctx - Verified caller.
 * @param setId - The set to link.
 * @param clientId - The order's client.
 * @throws {NotFoundError} When the set is missing or not the caller's.
 * @throws {ValidationError} When the set belongs to another client.
 */
async function assertSetUsable(
  deps: Pick<OrderDeps, "measurementSets">,
  ctx: AuthContext,
  setId: string,
  clientId: string,
): Promise<void> {
  const set = await deps.measurementSets.get(ctx, setId);
  if (!set) throw new NotFoundError("measurement set");
  if (set.clientId && set.clientId !== clientId) {
    throw new ValidationError({ measurementSetId: "The measurement set belongs to another client" });
  }
}

/**
 * Checks the links a request sets and fills the design from the pattern version.
 * A version, design or set the caller cannot see is 404; a design different from the version's, or a set that
 * belongs to another client of the caller, is 400. `null` clears a link and needs no check.
 *
 * @param deps - Repositories used for the visibility checks.
 * @param ctx - Verified caller.
 * @param links - The link fields of the request.
 * @param clientId - The order's client.
 * @returns The same links, with `designId` taken from the version when one is given.
 * @throws {NotFoundError} When a linked version, design or set is missing or not the caller's.
 * @throws {ValidationError} When the design does not match the version or the set is another client's.
 */
async function resolveOrderLinks<T extends OrderLinks>(
  deps: Pick<OrderDeps, "designs" | "versions" | "measurementSets">,
  ctx: AuthContext,
  links: T,
  clientId: string,
): Promise<T> {
  let resolved: OrderLinks = links;
  if (links.patternVersionId) {
    const designId = await designOfVersion(deps, ctx, { ...links, patternVersionId: links.patternVersionId });
    resolved = { ...links, designId };
  } else if (links.designId && !(await deps.designs.get(ctx, links.designId))) {
    throw new NotFoundError("design");
  }
  if (links.measurementSetId) await assertSetUsable(deps, ctx, links.measurementSetId, clientId);
  return resolved as T;
}

/**
 * Checks the stock items an order's fabric and lining link to (only ids that differ from the stored ones).
 *
 * @param deps - Stock repository.
 * @param ctx - Verified caller.
 * @param links - The ids of the request and the ids the order holds now (null for a new order).
 * @throws {AppError} STOCK_ITEM_NOT_FOUND or STOCK_ITEM_ARCHIVED.
 * @throws {ValidationError} When an item is of the wrong kind.
 */
async function assertStockLinks(
  deps: Pick<OrderDeps, "stock">,
  ctx: AuthContext,
  links: {
    readonly request: Pick<UpdateOrderInput, "fabricItemId" | "liningItemId">;
    readonly current: Pick<Order, "fabricItemId" | "liningItemId"> | null;
  },
): Promise<void> {
  const { request, current } = links;
  await assertStockItemUsable(deps, ctx, {
    id: request.fabricItemId,
    currentId: current?.fabricItemId ?? null,
    kind: "fabric",
  });
  await assertStockItemUsable(deps, ctx, {
    id: request.liningItemId,
    currentId: current?.liningItemId ?? null,
    kind: "lining",
  });
}

/**
 * Refuses a paid amount above the price.
 *
 * @param price - Price in piastres.
 * @param paid - Paid amount in piastres.
 * @throws {AppError} ORDER_PAID_TOO_HIGH.
 */
export function assertPaidWithinPrice(price: number, paid: number): void {
  if (paid > price) throw new AppError("ORDER_PAID_TOO_HIGH");
}

/**
 * Creates an order for one of the caller's clients, starting at "waiting for deposit".
 *
 * @param deps - Order, client and link repositories.
 * @param ctx - Verified caller.
 * @param input - Validated fields.
 * @returns The stored order.
 * @throws {NotFoundError} When the client, version, design or set is missing or not the caller's.
 * @throws {AppError} ORDER_PAID_TOO_HIGH when paid is above the price; STOCK_ITEM_NOT_FOUND or STOCK_ITEM_ARCHIVED for a stock link.
 * @throws {ValidationError} When the design does not match the version or the set is another client's.
 */
export async function createOrder(
  deps: OrderDeps,
  ctx: AuthContext,
  input: CreateOrderInput,
): Promise<Order> {
  assertPaidWithinPrice(input.pricePiastres, input.paidPiastres);
  if (!(await deps.clients.get(ctx, input.clientId))) throw new NotFoundError("client");
  await assertStockLinks(deps, ctx, { request: input, current: null });
  return deps.orders.create(ctx, await resolveOrderLinks(deps, ctx, input, input.clientId));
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
 * Edits an order (title, price, due date, notes, garment, appointment, links), keeping the paid amount within the price. The paid amount itself is changed only by payments.
 *
 * @param deps - Order repository.
 * @param ctx - Verified caller.
 * @param id - Order id.
 * @param patch - Fields to change.
 * @returns The updated order.
 * @throws {NotFoundError} When missing or not the caller's.
 * @throws {AppError} ORDER_PAID_TOO_HIGH when the new price is below what was paid; PAID_FIELD_MOVED when `paidPiastres` is sent; CHANGE_REQUEST_REQUIRED when a locked field changes after approval; STOCK_ITEM_NOT_FOUND or STOCK_ITEM_ARCHIVED for a stock link.
 * @throws {NotFoundError} When a linked version, design or set is not the caller's.
 * @throws {ValidationError} When the design does not match the version or the set is another client's.
 */
export async function updateOrder(
  deps: Pick<OrderDeps, "orders" | "designs" | "versions" | "measurementSets" | "stock">,
  ctx: AuthContext,
  id: string,
  patch: UpdateOrderInput,
): Promise<Order> {
  const { paidPiastres, ...requested } = patch;
  if (paidPiastres !== undefined) throw new AppError("PAID_FIELD_MOVED");
  const current = await getOrder(deps, ctx, id);
  const editable = withStockLinks(current, requested);
  await assertStockLinks(deps, ctx, { request: editable, current });
  assertPaidWithinPrice(patch.pricePiastres ?? current.pricePiastres, current.paidPiastres);
  assertNoLockedChange(current, editable);
  const updated = await deps.orders.update(
    ctx,
    id,
    await resolveOrderLinks(deps, ctx, editable, current.clientId),
  );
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
 * Deletes an order. The photo files go first, so a storage failure leaves the order in place and the request can be repeated.
 *
 * @param deps - Order repository.
 * @param ctx - Verified caller.
 * @param id - Order id.
 * @throws {NotFoundError} When missing or not the caller's.
 */
export async function deleteOrder(
  deps: Pick<OrderDeps, "orders"> & { readonly orderPhotoStorage: PhotoStorage },
  ctx: AuthContext,
  id: string,
): Promise<void> {
  if (!(await deps.orders.getPhotoPaths(ctx, id))) throw new NotFoundError("order");
  await deps.orderPhotoStorage.removeFolder(ctx.userId, id);
  if (!(await deps.orders.remove(ctx, id))) throw new NotFoundError("order");
}

/**
 * Lists the history of an order, oldest first.
 *
 * @param deps - Order repository.
 * @param ctx - Verified caller.
 * @param id - Order id.
 * @returns The events.
 * @throws {NotFoundError} When the order is missing or not the caller's.
 */
export async function listOrderEvents(
  deps: Pick<OrderDeps, "orders">,
  ctx: AuthContext,
  id: string,
): Promise<OrderEvent[]> {
  await getOrder(deps, ctx, id);
  return deps.orders.listEvents(ctx, id);
}

/**
 * Records that a ready message was opened in WhatsApp for an order (the kind only, never the text).
 *
 * @param deps - Order repository.
 * @param ctx - Verified caller.
 * @param id - Order id.
 * @param input - Which message.
 * @returns The new `message` event.
 * @throws {NotFoundError} When the order is missing or not the caller's.
 */
export async function recordOrderMessage(
  deps: Pick<OrderDeps, "orders">,
  ctx: AuthContext,
  id: string,
  input: OrderMessageInput,
): Promise<OrderEvent> {
  await getOrder(deps, ctx, id);
  return deps.orders.recordMessage(ctx, id, input.kind);
}

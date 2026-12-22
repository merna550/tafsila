/** In-memory workshop home for tests and `pnpm api:test`; it reads the same fake orders, events and clients as the other memory repositories. */
import { ORDER_STAGES, type HomeAppointment, type OrderStage } from "@tafsila/schemas";
import { cairoDay } from "../../domain/cairo-day";
import type { WorkshopHomeRepository } from "../../ports/workshop-home-repository";
import type { MemoryStore, OrderRow } from "./memory-store";

/**
 * Tells whether an order's last move to delivered is on or after a Cairo day.
 *
 * @param store - Shared fake database.
 * @param order - The order.
 * @param from - First day of the period.
 * @returns True for a delivered order whose delivery day is in the period.
 */
function deliveredSince(store: MemoryStore, order: OrderRow, from: string): boolean {
  if (order.stage !== "delivered") return false;
  const moves = store.orderEvents.filter(
    (event) => event.orderId === order.id && event.kind === "stage" && event.toStage === "delivered",
  );
  const last = moves.at(-1);
  return last !== undefined && cairoDay(new Date(last.at)) >= from;
}

/**
 * Creates the in-memory workshop home repository.
 *
 * @param store - Shared fake database.
 * @returns A WorkshopHomeRepository.
 */
export function createMemoryWorkshopHomeRepository(store: MemoryStore): WorkshopHomeRepository {
  return {
    canSeeMoney: (ctx) => Promise.resolve(!store.moneyDenied.has(ctx.userId)),
    counts(ctx, periods) {
      const own = store.orders.filter((order) => order.ownerId === ctx.userId);
      const byStage = Object.fromEntries(ORDER_STAGES.map((stage) => [stage, 0])) as Record<
        OrderStage,
        number
      >;
      for (const order of own) byStage[order.stage] += 1;
      const clients = store.clients.filter((client) => client.ownerId === ctx.userId);
      return Promise.resolve({
        byStage,
        deliveredThisWeek: own.filter((order) => deliveredSince(store, order, periods.weekStart)).length,
        newClients: clients.filter((client) => cairoDay(new Date(client.createdAt)) >= periods.monthStart)
          .length,
        totalClients: clients.length,
      });
    },
    appointmentsOn(ctx, day) {
      const rows: HomeAppointment[] = [];
      for (const order of store.orders) {
        const appointment = order.nextAppointment;
        const client = store.clients.find((c) => c.id === order.clientId);
        if (order.ownerId !== ctx.userId || !appointment || !client) continue;
        if (cairoDay(new Date(appointment.at)) !== day) continue;
        rows.push({
          orderId: order.id,
          orderNumber: order.number,
          orderTitle: order.title,
          clientName: client.name,
          stage: order.stage,
          kind: appointment.kind,
          at: new Date(appointment.at).toISOString(),
        });
      }
      const soonestFirst = rows.toSorted(
        (a, b) => a.at.localeCompare(b.at) || a.orderId.localeCompare(b.orderId),
      );
      return Promise.resolve(soonestFirst);
    },
  };
}

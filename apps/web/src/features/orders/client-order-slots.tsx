/** The order parts of a client's profile, built as elements for the page to hand to the clients feature (which must not import orders). Server-safe: it only creates elements of client components. */
import type { ClientProfileSlots } from "@/features/clients";
import {
  ClientAccountPanel,
  ClientOrdersPanel,
  ClientPaymentsPanel,
  ClientRecentOrdersPanel,
  NewOrderForClient,
} from "./ClientOrderSlots";
import { ClientMessageAction } from "./OrderWhatsAppActions";

/**
 * Builds the order parts of a client's profile.
 *
 * @param clientId - Client id.
 * @returns The slots the profile screen takes.
 */
export function clientOrderSlots(clientId: string): ClientProfileSlots {
  return {
    newOrder: <NewOrderForClient clientId={clientId} />,
    actions: <ClientMessageAction clientId={clientId} />,
    account: <ClientAccountPanel clientId={clientId} />,
    recentOrders: <ClientRecentOrdersPanel clientId={clientId} />,
    ordersTab: <ClientOrdersPanel clientId={clientId} />,
    paymentsTab: <ClientPaymentsPanel clientId={clientId} />,
  };
}

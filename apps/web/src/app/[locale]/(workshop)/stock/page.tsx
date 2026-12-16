/** The fabric stock route: composes the orders feature's stock container (stock screen with the order picker). */
import type { ReactElement } from "react";
import { StockWithOrders } from "@/features/orders";

/**
 * Renders the stock screen.
 *
 * @returns The page.
 */
export default function StockPage(): ReactElement {
  return <StockWithOrders />;
}

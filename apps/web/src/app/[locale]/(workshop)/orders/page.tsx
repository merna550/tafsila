/** The orders board route: composes the orders feature. */
import { Suspense, type ReactElement } from "react";
import { OrdersScreen } from "@/features/orders";

/**
 * Renders the orders board.
 *
 * @returns The page.
 */
export default function OrdersPage(): ReactElement {
  return (
    <Suspense>
      <OrdersScreen />
    </Suspense>
  );
}

/** The orders board route: composes the orders feature. */
import { isRequestLinkPublic } from "@tafsila/config";
import { Suspense, type ReactElement } from "react";
import { OrdersScreen } from "@/features/orders";

/**
 * Renders the orders board; the requests drawer shows the link only when public links are on (REQUEST_LINK_PUBLIC_ENABLED).
 *
 * @returns The page.
 */
export default function OrdersPage(): ReactElement {
  return (
    <Suspense>
      <OrdersScreen requestLinkAvailable={isRequestLinkPublic()} />
    </Suspense>
  );
}

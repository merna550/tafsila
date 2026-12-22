/** The client approval route of an order: composes the order-approval feature with the order id from the URL. */
import type { ReactElement } from "react";
import { OrderApprovalScreen } from "@/features/order-approval";

/**
 * Renders the approval screen of one order.
 *
 * @param props - Route params.
 * @param props.params - Holds the order id.
 * @returns The page.
 */
export default async function OrderApprovalPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>): Promise<ReactElement> {
  const { id } = await params;
  return <OrderApprovalScreen id={id} />;
}

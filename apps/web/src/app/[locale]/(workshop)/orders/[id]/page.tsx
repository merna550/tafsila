/** The order detail route: composes the orders feature with the id from the URL. */
import type { ReactElement } from "react";
import { FittingLink } from "@/features/fitting";
import { OrderDetailScreen } from "@/features/orders";
import { ApprovalLink } from "@/features/order-approval";
import { PriceFromCostLink, PricingLink } from "@/features/pricing";

/**
 * Renders one order.
 *
 * @param props - Route params.
 * @param props.params - Holds the order id.
 * @returns The page.
 */
export default async function OrderPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>): Promise<ReactElement> {
  const { id } = await params;
  return (
    <OrderDetailScreen
      id={id}
      fitting={<FittingLink orderId={id} />}
      approval={<ApprovalLink orderId={id} />}
      pricing={{ button: <PricingLink orderId={id} />, formLink: <PriceFromCostLink orderId={id} /> }}
    />
  );
}

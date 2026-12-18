/** The pricing route: composes the pricing feature with the order id from the URL. */
import type { ReactElement } from "react";
import { PricingScreen } from "@/features/pricing";

/**
 * Renders the pricing screen of one order.
 *
 * @param props - Route params.
 * @param props.params - Holds the order id.
 * @returns The page.
 */
export default async function PricingPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>): Promise<ReactElement> {
  const { id } = await params;
  return <PricingScreen id={id} />;
}

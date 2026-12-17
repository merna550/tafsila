/** The fitting route: composes the fitting feature with the order id from the URL. */
import type { ReactElement } from "react";
import { FittingScreen } from "@/features/fitting";

/**
 * Renders the fitting screen of one order.
 *
 * @param props - Route params.
 * @param props.params - Holds the order id.
 * @returns The page.
 */
export default async function FittingPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>): Promise<ReactElement> {
  const { id } = await params;
  return <FittingScreen id={id} />;
}

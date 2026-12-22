/** Dev-only: the real order page inside the workshop frame, without a sign-in (the API is mocked by the screenshot script); answers 404 in production. */
import { loadPublicConfig } from "@tafsila/config";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { FittingLink } from "@/features/fitting";
import { ApprovalLink } from "@/features/order-approval";
import { OrderDetailScreen } from "@/features/orders";
import { PriceFromCostLink, PricingLink } from "@/features/pricing";
import { WorkshopShell } from "@/features/workshop-shell";

/**
 * Shows one order page in the shell.
 *
 * @param props - Route params.
 * @param props.params - Holds the order id.
 * @returns The page.
 */
export default async function OrderDevPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>): Promise<ReactElement> {
  if (loadPublicConfig().appEnv === "production") notFound();
  const { id } = await params;
  return (
    <WorkshopShell initial="M" isAdmin>
      <OrderDetailScreen
        id={id}
        fitting={<FittingLink orderId={id} />}
        approval={<ApprovalLink orderId={id} />}
        pricing={{ button: <PricingLink orderId={id} />, formLink: <PriceFromCostLink orderId={id} /> }}
      />
    </WorkshopShell>
  );
}

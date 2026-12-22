/** Dev-only: the real approval screen inside the workshop frame, without a sign-in (the API is mocked by the screenshot script); answers 404 in production. */
import { loadPublicConfig } from "@tafsila/config";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { OrderApprovalScreen } from "@/features/order-approval";
import { WorkshopShell } from "@/features/workshop-shell";

/**
 * Shows the approval screen of one order in the shell.
 *
 * @param props - Route params.
 * @param props.params - Holds the order id.
 * @returns The page.
 */
export default async function OrderApprovalDevPage({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>): Promise<ReactElement> {
  if (loadPublicConfig().appEnv === "production") notFound();
  const { id } = await params;
  return (
    <WorkshopShell initial="M" isAdmin>
      <OrderApprovalScreen id={id} />
    </WorkshopShell>
  );
}

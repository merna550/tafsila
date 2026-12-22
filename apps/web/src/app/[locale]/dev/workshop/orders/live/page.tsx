/** Dev-only: the real orders screen inside the workshop frame, without a sign-in (the API is mocked by the screenshot script); answers 404 in production. */
import { loadPublicConfig } from "@tafsila/config";
import { notFound } from "next/navigation";
import { Suspense, type ReactElement } from "react";
import { OrdersScreen } from "@/features/orders";
import { WorkshopShell } from "@/features/workshop-shell";

/**
 * Shows the orders screen in the shell.
 *
 * @returns The page.
 */
export default function OrdersLivePage(): ReactElement {
  if (loadPublicConfig().appEnv === "production") notFound();
  return (
    <WorkshopShell initial="M" isAdmin>
      <Suspense>
        <OrdersScreen requestLinkAvailable />
      </Suspense>
    </WorkshopShell>
  );
}

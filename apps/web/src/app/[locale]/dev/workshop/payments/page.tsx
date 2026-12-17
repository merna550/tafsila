/** Dev-only: the real payments screen inside the workshop frame, without a sign-in (the API is mocked by the screenshot script); answers 404 in production. */
import { loadPublicConfig } from "@tafsila/config";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { PaymentsScreen } from "@/features/payments";
import { WorkshopShell } from "@/features/workshop-shell";

/**
 * Shows the payments screen in the shell.
 *
 * @returns The page.
 */
export default function PaymentsLivePage(): ReactElement {
  if (loadPublicConfig().appEnv === "production") notFound();
  return (
    <WorkshopShell initial="M" isAdmin>
      <PaymentsScreen />
    </WorkshopShell>
  );
}

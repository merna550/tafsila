/** Dev-only: the real clients list inside the workshop frame, without a sign-in (the API is mocked by the screenshot script); answers 404 in production. */
import { loadPublicConfig } from "@tafsila/config";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { ClientsScreen } from "@/features/clients";
import { WorkshopShell } from "@/features/workshop-shell";

/**
 * Shows the clients screen in the shell.
 *
 * @returns The page.
 */
export default function ClientsLivePage(): ReactElement {
  if (loadPublicConfig().appEnv === "production") notFound();
  return (
    <WorkshopShell initial="M" isAdmin>
      <ClientsScreen />
    </WorkshopShell>
  );
}

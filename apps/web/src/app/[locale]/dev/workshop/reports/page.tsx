/** Dev-only: the real reports screen inside the workshop frame, without a sign-in (the API is mocked by the screenshot script); answers 404 in production. */
import { loadPublicConfig } from "@tafsila/config";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { ReportsScreen } from "@/features/reports";
import { WorkshopShell } from "@/features/workshop-shell";

/**
 * Shows the reports screen in the shell.
 *
 * @returns The page.
 */
export default function ReportsLivePage(): ReactElement {
  if (loadPublicConfig().appEnv === "production") notFound();
  return (
    <WorkshopShell initial="M" isAdmin>
      <ReportsScreen />
    </WorkshopShell>
  );
}

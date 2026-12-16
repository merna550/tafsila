/** Dev-only: the real size charts screen inside the workshop frame, without a sign-in (the API is mocked by the screenshot script); answers 404 in production. */
import { loadPublicConfig } from "@tafsila/config";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { SizeChartsScreen } from "@/features/size-charts";
import { WorkshopShell } from "@/features/workshop-shell";

/**
 * Shows the size charts screen in the shell.
 *
 * @returns The page.
 */
export default function SizeChartsDevPage(): ReactElement {
  if (loadPublicConfig().appEnv === "production") notFound();
  return (
    <WorkshopShell initial="M" isAdmin>
      <SizeChartsScreen />
    </WorkshopShell>
  );
}

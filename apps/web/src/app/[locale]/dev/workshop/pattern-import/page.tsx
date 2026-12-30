/** Dev-only: the imported files and their dialog, without a sign-in (the browser tests answer the API); 404 in production. */
import { loadPublicConfig } from "@tafsila/config";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { ImportedDrawings } from "@/features/pattern-import";
import { WorkshopShell } from "@/features/workshop-shell";

/**
 * Shows the list in the workshop frame, as `/designs/new` does.
 *
 * @returns The page.
 */
export default function ImportedDrawingsDevPage(): ReactElement {
  if (loadPublicConfig().appEnv === "production") notFound();
  return (
    <WorkshopShell initial="M" isAdmin>
      <ImportedDrawings />
    </WorkshopShell>
  );
}

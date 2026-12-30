/** Dev-only: the imported files and their dialog, without a sign-in (the browser tests answer the API); 404 in production. */
import { loadPublicConfig } from "@tafsila/config";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { ImportedDrawings } from "@/features/pattern-import";

/**
 * Shows the list on a plain page in the workshop look.
 *
 * @returns The page.
 */
export default function ImportedDrawingsDevPage(): ReactElement {
  if (loadPublicConfig().appEnv === "production") notFound();
  return (
    <main data-brand="workshop" className="mx-auto max-w-4xl p-4">
      <ImportedDrawings />
    </main>
  );
}

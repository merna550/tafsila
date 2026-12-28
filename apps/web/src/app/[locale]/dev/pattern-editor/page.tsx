/** Test-only page of the pattern editor prototype (spike #541); never merged. */
import { loadPublicConfig } from "@tafsila/config";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { PatternEditor } from "@/features/pattern-editor/PatternEditor";

/**
 * Renders the prototype; answers 404 in production.
 *
 * @returns The editor page.
 */
export default function PatternEditorDevPage(): ReactElement {
  if (loadPublicConfig().appEnv === "production") notFound();
  return <PatternEditor />;
}

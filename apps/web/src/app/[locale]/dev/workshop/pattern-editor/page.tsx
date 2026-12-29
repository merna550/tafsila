/** Dev-only: the real pattern editor without a sign-in (the browser tests answer its API calls); answers 404 in production. */
import { loadPublicConfig } from "@tafsila/config";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { PatternEditorScreen } from "@/features/pattern-editor";

/** Ids of the seed design and version; the tests answer with a version of these ids. */
const DESIGN_ID = "00000000-0000-4000-8000-0000000000d2";
const VERSION_ID = "00000000-0000-4000-8000-0000000000e2";

/**
 * Shows the editor on one version.
 *
 * @returns The page.
 */
export default function PatternEditorDevPage(): ReactElement {
  if (loadPublicConfig().appEnv === "production") notFound();
  return <PatternEditorScreen designId={DESIGN_ID} versionId={VERSION_ID} />;
}

/** Dev-only: the editor on a drawing without a design, without a sign-in (the browser tests answer its API calls); 404 in production. */
import { loadPublicConfig } from "@tafsila/config";
import { notFound } from "next/navigation";
import type { ReactElement } from "react";
import { DrawingEditorScreen } from "@/features/pattern-editor";

/** Id of the document the tests answer with. */
const DOCUMENT_ID = "00000000-0000-4000-8000-0000000000e1";

/**
 * Shows the editor on one stored document.
 *
 * @returns The page.
 */
export default function DrawingEditorDevPage(): ReactElement {
  if (loadPublicConfig().appEnv === "production") notFound();
  return <DrawingEditorScreen documentId={DOCUMENT_ID} />;
}

/** The page that edits a drawing of its own: imported or drawn, without a design (issue #551). */
import type { ReactElement } from "react";
import { DrawingEditorScreen } from "@/features/pattern-editor";

/**
 * Renders the editor of one stored document.
 *
 * @param props - Route params.
 * @param props.params - Holds the document id.
 * @returns The page.
 */
export default async function EditDrawingPage({
  params,
}: Readonly<{ params: Promise<{ documentId: string }> }>): Promise<ReactElement> {
  const { documentId } = await params;
  return <DrawingEditorScreen documentId={documentId} />;
}

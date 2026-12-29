/** The page that edits a saved pattern version by hand. */
import type { ReactElement } from "react";
import { PatternEditorScreen } from "@/features/pattern-editor";

/**
 * Renders the editor of one version.
 *
 * @param props - Route params.
 * @param props.params - Holds the design and version ids.
 * @returns The page.
 */
export default async function EditPatternPage({
  params,
}: Readonly<{ params: Promise<{ id: string; versionId: string }> }>): Promise<ReactElement> {
  const { id, versionId } = await params;
  return <PatternEditorScreen designId={id} versionId={versionId} />;
}

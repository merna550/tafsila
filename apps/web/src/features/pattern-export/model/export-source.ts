/** What an export is made from: the stored inputs of a saved version and the text printed on the file (issue #289). */
import { ENGINE_VERSION } from "@tafsila/engine/version";
import type { PatternDocument, PatternDocumentListItem, PatternVersionDetail } from "@tafsila/schemas";
import { versionPreviewInput } from "@/features/pattern-versions";
import type { DocumentContent, ExportJob, VersionContent } from "@/shared/pattern-export";

/** The part of an export job that does not depend on the chosen file. */
export type ExportSource = (VersionContent | DocumentContent) & Pick<ExportJob, "meta">;

/**
 * Builds the source of an export from a saved version.
 *
 * @param input - The version, the design title and the client name (empty when there is none).
 * @returns The inputs and the print meta; the version's own creation time fixes the file's date.
 */
export function exportSourceOf(input: {
  readonly version: PatternVersionDetail["version"];
  readonly title: string;
  readonly clientLabel: string;
}): VersionContent & Pick<ExportJob, "meta"> {
  const { version, title, clientLabel } = input;
  return {
    input: versionPreviewInput(version),
    meta: {
      title,
      versionNo: version.versionNo,
      clientLabel,
      engineVersion: version.engineVersion,
      createdAt: version.createdAt,
    },
  };
}

/**
 * What a drawing without a pattern version prints on its files (issue #551): its own title and version number, and the
 * engine that draws its cut line now.
 *
 * @param stored - The stored document.
 * @param newestVersionNo - Number of its newest version, once the list is loaded.
 * @returns The print meta, without a client.
 */
export function storedDocumentMeta(
  stored: Pick<PatternDocumentListItem, "title" | "lastVersionNo" | "createdAt">,
  newestVersionNo: number = stored.lastVersionNo,
): ExportJob["meta"] {
  return {
    title: stored.title,
    versionNo: newestVersionNo,
    clientLabel: "",
    engineVersion: ENGINE_VERSION,
    createdAt: stored.createdAt,
  };
}

/**
 * Builds the source of an export from a drawing of the editor. The file says that the pattern was edited once its
 * drawing no longer is what the design gives, because the printed version number alone would promise that.
 *
 * @param source - The source it was opened from; only its print meta is used.
 * @param document - The drawing.
 * @param editedTitle - The title with the word "edited" in the page language.
 * @returns The drawing with the same print meta.
 */
export function documentExportSource(
  source: Pick<ExportJob, "meta">,
  document: PatternDocument,
  editedTitle: string,
): ExportSource {
  const isEdited = document.origin.kind === "engine" && document.origin.detached;
  return { document, meta: isEdited ? { ...source.meta, title: editedTitle } : source.meta };
}

/** Query keys of stored pattern documents, shared by the editor and its start screen (decision 30-5). */

/**
 * Key of the document of a pattern version. It is apart from `lists`, so refreshing a list never replaces the drawing a
 * page works on.
 *
 * @param versionId - Pattern version id.
 * @returns The query key.
 */
function ofVersion(versionId: string): readonly ["pattern-document-of-version", string] {
  return ["pattern-document-of-version", versionId] as const;
}

/**
 * Key of a document opened by its own id, apart from `lists` for the same reason.
 *
 * @param id - Document id.
 * @returns The query key.
 */
function opened(id: string): readonly ["pattern-document-opened", string] {
  return ["pattern-document-opened", id] as const;
}

/**
 * Key of the versions of one document.
 *
 * @param id - Document id.
 * @returns The query key.
 */
function versions(id: string): readonly ["pattern-document-versions", string] {
  return ["pattern-document-versions", id] as const;
}

/**
 * Key of the state of a document that another page saved.
 *
 * @param id - Document id.
 * @returns The query key.
 */
function newer(id: string): readonly ["pattern-document-newer", string] {
  return ["pattern-document-newer", id] as const;
}

/** All query keys of pattern documents. */
export const patternDocumentKeys = {
  lists: ["pattern-documents"] as const,
  ofVersion,
  opened,
  versions,
  newer,
};

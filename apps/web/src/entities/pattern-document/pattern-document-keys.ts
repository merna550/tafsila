/** Query keys of stored pattern documents, shared by the editor and its start screen (decision 30-5). */

/**
 * Key of one open document. It is apart from `lists`, so refreshing a list never replaces the drawing a page works on.
 *
 * @param id - Document id.
 * @returns The query key.
 */
function detail(id: string): readonly ["pattern-document", string] {
  return ["pattern-document", id] as const;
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

/** All query keys of pattern documents. */
export const patternDocumentKeys = { lists: ["pattern-documents"] as const, detail, versions };

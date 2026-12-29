"use client";
/** Hooks that open and create stored pattern documents and work with their versions (FR-EDIT-04, ADR-549). */
import { openPatternDocument } from "@tafsila/pattern-document";
import {
  patternDocumentDetailSchema,
  patternDocumentVersionListSchema,
  patternDocumentVersionSchema,
  type CreatePatternDocumentInput,
  type PatternDocument,
  type PatternDocumentDetail,
  type PatternDocumentVersion,
} from "@tafsila/schemas";
import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query";
import { apiRequest } from "@/shared/api";
import { patternDocumentKeys } from "../pattern-document-keys";

/** A stored document, checked and brought to this app's format. */
export type OpenedPatternDocument = Omit<PatternDocumentDetail, "document"> & {
  /** The working copy. */
  readonly document: PatternDocument;
};

/**
 * Checks the content of a stored document.
 *
 * @param detail - What the API answered.
 * @returns The document, ready to edit.
 * @throws {PatternDocumentError} When it is invalid or made by a newer app.
 */
export function openDetail(detail: PatternDocumentDetail): OpenedPatternDocument {
  return { ...detail, document: openPatternDocument(detail.document) };
}

/**
 * Opens a document for editing. It is read once and never refreshed behind the user's back: from then on the page holds
 * the newest state and autosave sends it. Every visit reads it again.
 *
 * @param id - Document id.
 * @returns The query.
 */
export function usePatternDocument(id: string): UseQueryResult<OpenedPatternDocument> {
  return useQuery({
    queryKey: patternDocumentKeys.detail(id),
    queryFn: async ({ signal }) =>
      openDetail(
        await apiRequest(`/pattern-documents/${id}`, { schema: patternDocumentDetailSchema, signal }),
      ),
    staleTime: Infinity,
    gcTime: 0,
  });
}

/**
 * Creates a document from a saved pattern version, from a drawing, or as a copy.
 *
 * @returns The mutation.
 */
export function useCreatePatternDocument(): UseMutationResult<
  PatternDocumentDetail,
  Error,
  CreatePatternDocumentInput
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreatePatternDocumentInput) =>
      apiRequest("/pattern-documents", { method: "POST", body, schema: patternDocumentDetailSchema }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: patternDocumentKeys.lists }),
  });
}

/**
 * Lists the versions of a document, newest first.
 *
 * @param id - Document id.
 * @returns The query.
 */
export function usePatternDocumentVersions(id: string): UseQueryResult<PatternDocumentVersion[]> {
  return useQuery({
    queryKey: patternDocumentKeys.versions(id),
    queryFn: async ({ signal }) => {
      const path = `/pattern-documents/${id}/versions`;
      return (await apiRequest(path, { schema: patternDocumentVersionListSchema, signal })).items;
    },
  });
}

/**
 * Keeps the stored state as a version. Flush the autosave first and pass its revision.
 *
 * @param id - Document id.
 * @returns The mutation; its variable is the base revision.
 */
export function useKeepPatternDocumentVersion(
  id: string,
): UseMutationResult<PatternDocumentVersion, Error, number> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (baseRevision: number) =>
      apiRequest(`/pattern-documents/${id}/versions`, {
        method: "POST",
        body: { baseRevision },
        schema: patternDocumentVersionSchema,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: patternDocumentKeys.versions(id) }),
  });
}

/** Which version to bring back. */
export interface RestoreInput {
  /** Version id. */
  readonly versionId: string;
  /** Revision of the autosave, after a flush. */
  readonly baseRevision: number;
}

/**
 * Makes an older version the working copy; the state before it is kept as a version. The page then calls `adopt` of
 * the autosave with the new revision and shows the returned document.
 *
 * @param id - Document id.
 * @returns The mutation.
 */
export function useRestorePatternDocumentVersion(
  id: string,
): UseMutationResult<OpenedPatternDocument, Error, RestoreInput> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ versionId, baseRevision }: RestoreInput) =>
      openDetail(
        await apiRequest(`/pattern-documents/${id}/versions/${versionId}/restore`, {
          method: "POST",
          body: { baseRevision },
          schema: patternDocumentDetailSchema,
        }),
      ),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: patternDocumentKeys.lists }),
        queryClient.invalidateQueries({ queryKey: patternDocumentKeys.versions(id) }),
      ]),
  });
}

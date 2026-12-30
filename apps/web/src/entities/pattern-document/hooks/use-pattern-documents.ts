"use client";
/** Calls and hooks that open stored pattern documents and work with their versions (FR-EDIT-04, ADR-549). */
import { openPatternDocument } from "@tafsila/pattern-document";
import {
  patternDocumentDetailSchema,
  patternDocumentPageSchema,
  patternDocumentVersionListSchema,
  patternDocumentVersionSchema,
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
import { z } from "zod";
import { apiRequest } from "@/shared/api";
import { patternDocumentKeys } from "../pattern-document-keys";

/** Fail at once without a network instead of waiting for it: the page is locked while one of these runs. */
const NETWORK_MODE = "always";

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
 * Reads a stored document as it is now.
 *
 * @param id - Document id.
 * @returns The document.
 * @throws {ApiError} When it cannot be read.
 */
export async function fetchPatternDocument(id: string): Promise<OpenedPatternDocument> {
  return openDetail(await apiRequest(`/pattern-documents/${id}`, { schema: patternDocumentDetailSchema }));
}

/**
 * Finds the drawing made from a pattern version, or makes it. Looking first means that a call whose answer was lost can
 * be made again without a second drawing.
 *
 * @param versionId - Pattern version id.
 * @returns The drawing that was changed last.
 * @throws {ApiError} When it can be neither read nor made.
 */
export async function openVersionDocument(versionId: string): Promise<OpenedPatternDocument> {
  const { items } = await apiRequest("/pattern-documents", {
    query: { sourceVersionId: versionId, limit: 1 },
    schema: patternDocumentPageSchema,
  });
  if (items[0]) return fetchPatternDocument(items[0].id);
  const body = { versionId };
  return openDetail(
    await apiRequest("/pattern-documents", { method: "POST", body, schema: patternDocumentDetailSchema }),
  );
}

/**
 * Opens the drawing of a pattern version for editing. It is read once and never refreshed behind the user's back: from
 * then on the page holds the newest state and autosave sends it. Every visit reads it again. The request is not cancelled
 * with the page, because a cancelled one could still make the drawing.
 *
 * @param versionId - Pattern version id.
 * @returns The query.
 */
export function useVersionDocument(versionId: string): UseQueryResult<OpenedPatternDocument> {
  return useQuery({
    queryKey: patternDocumentKeys.ofVersion(versionId),
    queryFn: () => openVersionDocument(versionId),
    staleTime: Infinity,
    gcTime: 0,
  });
}

/**
 * Opens a drawing by its own id, for one that comes from no pattern version (issue #551). Like
 * {@link useVersionDocument} it is read once and never refreshed behind the user's back.
 *
 * @param id - Document id.
 * @returns The query.
 */
export function usePatternDocument(id: string): UseQueryResult<OpenedPatternDocument> {
  return useQuery({
    queryKey: patternDocumentKeys.opened(id),
    queryFn: () => fetchPatternDocument(id),
    staleTime: Infinity,
    gcTime: 0,
  });
}

/**
 * Tells when another page saved the document, for the question about the two drawings.
 *
 * @param id - Document id.
 * @param isConflict - Whether there is a conflict now; nothing is read without one.
 * @returns The time, or undefined until it is known.
 */
export function useNewerSavedAt(id: string, isConflict: boolean): string | undefined {
  const { data, isFetching } = useQuery({
    queryKey: patternDocumentKeys.newer(id),
    queryFn: async () => (await fetchPatternDocument(id)).updatedAt,
    enabled: isConflict,
    staleTime: 0,
  });
  return isConflict && !isFetching ? data : undefined;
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
    networkMode: NETWORK_MODE,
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
    networkMode: NETWORK_MODE,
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

/**
 * Deletes one version. The server never deletes the first one.
 *
 * @param id - Document id.
 * @returns The mutation; its variable is the version id.
 */
export function useDeletePatternDocumentVersion(id: string): UseMutationResult<undefined, Error, string> {
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: NETWORK_MODE,
    mutationFn: (versionId: string) =>
      apiRequest(`/pattern-documents/${id}/versions/${versionId}`, {
        method: "DELETE",
        schema: z.undefined(),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: patternDocumentKeys.versions(id) }),
  });
}

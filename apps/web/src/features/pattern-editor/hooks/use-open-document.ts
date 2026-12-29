"use client";
/** Hook that loads a saved version with its stored drawing and shows the drawing, once. */
import type { PatternDocument, PatternVersionDetail } from "@tafsila/schemas";
import { useEffect, useState } from "react";
import { useVersionDocument, type OpenedPatternDocument } from "@/entities/pattern-document";
import { useDesign } from "@/features/design-picker";
import { useVersion } from "@/features/pattern-versions";
import type { EditorAnswers, EditorClient } from "@/shared/pattern-editor";
import { previewErrorToApiError } from "@/shared/pattern-preview";
import { useEditorStore } from "./use-editor-store";

/** What the screen needs to know about the opening. */
export interface OpenDocument {
  /** The saved version, once loaded. */
  readonly detail: PatternVersionDetail | undefined;
  /** The stored drawing as it was opened, once loaded. */
  readonly stored: OpenedPatternDocument | undefined;
  /** The design title, once loaded. */
  readonly title: string | undefined;
  /** True until the drawing is on screen or an error is. */
  readonly isPending: boolean;
  /** Why the drawing could not be opened. */
  readonly error: unknown;
  /** Tries again. */
  readonly retry: () => void;
}

/**
 * Draws every piece of a document in the worker.
 *
 * @param run - Sends a request to the worker.
 * @param doc - The document.
 * @returns The drawing, or null when the screen was closed meanwhile.
 * @throws {ApiError} When it cannot be drawn.
 */
export async function drawDocument(
  run: EditorClient["run"],
  doc: PatternDocument,
): Promise<EditorAnswers["open"] | null> {
  const outcome = await run("open", { doc });
  if ("stale" in outcome) return null;
  if (!outcome.ok) throw previewErrorToApiError(outcome.error);
  return outcome.answer;
}

/**
 * Opens the drawing of a version; the first visit makes it on the server. A later refetch never replaces a drawing that
 * is being edited.
 *
 * @param designId - The design, for its title.
 * @param versionId - The version.
 * @param run - Sends a request to the worker.
 * @returns The loaded parts and the state.
 */
export function useOpenDocument(designId: string, versionId: string, run: EditorClient["run"]): OpenDocument {
  const version = useVersion(versionId);
  const design = useDesign(designId);
  const drawing = useVersionDocument(versionId);
  const openedId = useEditorStore((state) => state.documentId);
  const [failure, setFailure] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const stored = drawing.data;
  useEffect(() => () => useEditorStore.getState().reset(), []);
  useEffect(() => {
    if (!stored) return;
    /**
     * Whether the drawing is on screen. In development React runs the effect twice; the second answer must not undo a
     * first edit.
     *
     * @returns True once it was opened.
     */
    const isOpen = (): boolean => useEditorStore.getState().documentId === stored.id;
    if (isOpen()) return;
    drawDocument(run, stored.document).then((answer) => {
      if (answer && !isOpen()) useEditorStore.getState().open(stored.id, stored.document, answer);
    }, setFailure);
  }, [stored, run, attempt]);
  const queries = [version, design, drawing];
  const error = queries.find((query) => query.error)?.error ?? failure;
  const isOpen = stored !== undefined && openedId === stored.id;
  const isLoaded = version.data !== undefined && design.data !== undefined;
  return {
    detail: version.data,
    stored,
    title: design.data?.design.title,
    isPending: !(isOpen && isLoaded) && !error,
    error: isOpen && isLoaded ? null : error,
    retry: () => {
      setFailure(null);
      setAttempt((count) => count + 1);
      for (const query of queries) if (query.error) void query.refetch();
    },
  };
}

"use client";
/** Hook that loads a saved version and opens it as a document in the worker, once. */
import type { PatternVersionDetail } from "@tafsila/schemas";
import { useEffect, useState } from "react";
import { useDesign } from "@/features/design-picker";
import { useVersion, versionPreviewInput } from "@/features/pattern-versions";
import type { ApiError } from "@/shared/api";
import type { EditorClient } from "@/shared/pattern-editor";
import { previewErrorToApiError } from "@/shared/pattern-preview";
import { useEditorStore } from "./use-editor-store";

/** What the screen needs to know about the opening. */
export interface OpenVersion {
  /** The saved version, once loaded, and whether an older engine saved it. */
  readonly detail: PatternVersionDetail | undefined;
  /** The design title, once loaded. */
  readonly title: string | undefined;
  /** True until the drawing is on screen or an error is. */
  readonly isPending: boolean;
  /** Why the version could not be opened. */
  readonly error: unknown;
  /** Tries again. */
  readonly retry: () => void;
}

/**
 * Opens a version. A later refetch of the same version never replaces a drawing that is being edited.
 *
 * @param designId - The design, for its title.
 * @param versionId - The version.
 * @param run - Sends a request to the worker.
 * @returns The loaded parts and the state.
 */
export function useOpenVersion(designId: string, versionId: string, run: EditorClient["run"]): OpenVersion {
  const query = useVersion(versionId);
  const design = useDesign(designId);
  const openedId = useEditorStore((state) => state.versionId);
  const [failure, setFailure] = useState<ApiError | null>(null);
  const [attempt, setAttempt] = useState(0);
  const version = query.data?.version;
  const title = design.data?.design.title;
  useEffect(() => () => useEditorStore.getState().reset(), []);
  useEffect(() => {
    if (!version || title === undefined || useEditorStore.getState().versionId === versionId) return;
    void run("open", { input: versionPreviewInput(version), title, versionId }).then((outcome) => {
      // In development React runs the effect twice; the second answer must not undo a first edit.
      if ("stale" in outcome || useEditorStore.getState().versionId === versionId) return;
      if (outcome.ok) useEditorStore.getState().open(versionId, outcome.answer);
      else setFailure(previewErrorToApiError(outcome.error));
    });
  }, [version, title, versionId, run, attempt]);
  const error = query.error ?? design.error ?? failure;
  return {
    detail: query.data,
    title,
    isPending: openedId !== versionId && !error,
    error: openedId === versionId ? null : error,
    retry: () => {
      setFailure(null);
      setAttempt((count) => count + 1);
      if (query.error) void query.refetch();
      if (design.error) void design.refetch();
    },
  };
}

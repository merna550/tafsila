"use client";
/** Hooks that load a stored drawing, of a pattern version or by its own id, and show it once (issues #575, #551). */
import type { PatternDocument, PatternVersionDetail } from "@tafsila/schemas";
import type { UseQueryResult } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  usePatternDocument,
  useVersionDocument,
  type OpenedPatternDocument,
} from "@/entities/pattern-document";
import { useDesign } from "@/features/design-picker";
import { useVersion } from "@/features/pattern-versions";
import type { EditorAnswers, EditorClient } from "@/shared/pattern-editor";
import { previewErrorToApiError } from "@/shared/pattern-preview";
import { useEditorStore } from "./use-editor-store";

/** What the frame of the screen needs to know about the opening. */
export interface OpeningState {
  /** True until the drawing is on screen or an error is. */
  readonly isPending: boolean;
  /** Why the drawing could not be opened. */
  readonly error: unknown;
  /** Tries again. */
  readonly retry: () => void;
}

/** A stored drawing being opened. */
export interface OpenDrawing extends OpeningState {
  /** The stored drawing as it was opened, once loaded. */
  readonly stored: OpenedPatternDocument | undefined;
}

/** The drawing of a pattern version being opened. */
export interface OpenVersionDrawing extends OpenDrawing {
  /** The saved version, once loaded. */
  readonly detail: PatternVersionDetail | undefined;
  /** The design title, once loaded. */
  readonly title: string | undefined;
}

/** The parts of a query the opening reads. */
type LoadedPart<Data> = Pick<UseQueryResult<Data>, "data" | "error" | "refetch">;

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
 * Shows a stored drawing on the canvas once it is loaded. A later refetch never replaces a drawing that is being edited.
 *
 * @param run - Sends a request to the worker.
 * @param drawing - Loads the drawing.
 * @param others - What else must be loaded before the screen can show.
 * @returns The drawing and the state.
 */
function useShownDrawing(
  run: EditorClient["run"],
  drawing: LoadedPart<OpenedPatternDocument>,
  others: readonly LoadedPart<unknown>[] = [],
): OpenDrawing {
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
  const queries = [...others, drawing];
  const error = queries.find((query) => query.error)?.error ?? failure;
  const isOpen = stored !== undefined && openedId === stored.id;
  const isLoaded = others.every((query) => query.data !== undefined);
  return {
    stored,
    isPending: !(isOpen && isLoaded) && !error,
    error: isOpen && isLoaded ? null : error,
    retry: () => {
      setFailure(null);
      setAttempt((count) => count + 1);
      for (const query of queries) if (query.error) void query.refetch();
    },
  };
}

/**
 * Opens the drawing of a version; the first visit makes it on the server.
 *
 * @param designId - The design, for its title.
 * @param versionId - The version.
 * @param run - Sends a request to the worker.
 * @returns The loaded parts and the state.
 */
export function useOpenVersionDrawing(
  designId: string,
  versionId: string,
  run: EditorClient["run"],
): OpenVersionDrawing {
  const version = useVersion(versionId);
  const design = useDesign(designId);
  const opening = useShownDrawing(run, useVersionDocument(versionId), [version, design]);
  return { ...opening, detail: version.data, title: design.data?.design.title };
}

/**
 * Opens a drawing by its own id: one that was imported or drawn, so it has no design and no pattern version.
 *
 * @param documentId - The document.
 * @param run - Sends a request to the worker.
 * @returns The drawing and the state.
 */
export function useOpenStoredDrawing(documentId: string, run: EditorClient["run"]): OpenDrawing {
  return useShownDrawing(run, usePatternDocument(documentId));
}

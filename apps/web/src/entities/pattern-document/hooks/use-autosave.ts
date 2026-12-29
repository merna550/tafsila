"use client";
/** Hook that saves the open pattern document by itself and tells the page how that goes (FR-EDIT-04, ADR-549). */
import {
  savePatternDocumentResultSchema,
  type PatternDocument,
  type SavePatternDocumentResult,
} from "@tafsila/schemas";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest } from "@/shared/api";
import { useLeaveWarning } from "@/shared/hooks/use-leave-warning";
import { createAutosave, type Autosave, type AutosaveState } from "../autosave";
import { patternDocumentKeys } from "../pattern-document-keys";

/** Holds the revision the page works on. A holder, not the query cache: another tab must never move it. */
export interface RevisionHolder {
  /** The revision the next save is based on. */
  current: number;
}

/**
 * Builds the function that sends one document and moves the revision on.
 *
 * @param id - Document id.
 * @param revision - Where the revision is kept.
 * @param onSaved - Told about each stored document.
 * @returns The save function of the autosave controller.
 */
export function createDocumentSave(
  id: string,
  revision: RevisionHolder,
  onSaved: (result: SavePatternDocumentResult) => void,
): (document: PatternDocument) => Promise<void> {
  return async (document) => {
    const baseRevision = revision.current;
    const result = await apiRequest(`/pattern-documents/${id}`, {
      method: "PUT",
      body: { document, baseRevision },
      schema: savePatternDocumentResultSchema,
    });
    // A restore may have moved the page on while this answer was on its way.
    if (revision.current === baseRevision) revision.current = result.revision;
    onSaved(result);
  };
}

/**
 * Saves at once when the tab is hidden: the browser may stop it without another event.
 *
 * @param flush - Sends what is unsaved.
 * @returns Stops listening.
 */
export function flushWhenHidden(flush: () => Promise<boolean>): () => void {
  /** Sends unsaved work when the page is no longer seen. */
  const onChange = (): void => {
    if (document.visibilityState === "hidden") void flush();
  };
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

/** The document a page opened. */
export interface AutosaveTarget {
  /** Document id. */
  readonly id: string;
  /** Its revision when it was opened. */
  readonly revision: number;
}

/** What the editor page uses. */
export interface AutosaveResult {
  /** How saving goes. */
  readonly state: AutosaveState;
  /** Call with the document after every edit. */
  readonly change: (document: PatternDocument) => void;
  /** Sends unsaved edits now. Wait for true before keeping or restoring a version. */
  readonly flush: () => Promise<boolean>;
  /** The stored revision this page works on. */
  readonly revision: () => number;
  /** Tells that the page now shows another stored state (after a restore, or after opening the other copy). */
  readonly adopt: (revision: number) => void;
}

/**
 * Saves the open document. Unsent edits live in the page only, so the browser asks before it is closed.
 * Give the component that calls it `key={id}`: each document needs its own revision.
 *
 * @param target - The document as it was opened.
 * @returns The state and the controls.
 */
export function useAutosave({ id, revision: openedAt }: AutosaveTarget): AutosaveResult {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AutosaveState>({ status: "saved" });
  const revision = useRef(openedAt);
  const controller = useRef<Autosave<PatternDocument> | null>(null);

  useEffect(() => {
    let versionNo: number | undefined;
    const save = createDocumentSave(id, revision, (result) => {
      void queryClient.invalidateQueries({ queryKey: patternDocumentKeys.lists });
      if (result.lastVersionNo === versionNo) return;
      versionNo = result.lastVersionNo;
      void queryClient.invalidateQueries({ queryKey: patternDocumentKeys.versions(id) });
    });
    const autosave = createAutosave({ save, onState: setState });
    controller.current = autosave;
    const stopListening = flushWhenHidden(autosave.flush);
    return () => {
      stopListening();
      void autosave.flush().finally(autosave.dispose);
    };
  }, [id, queryClient]);

  useLeaveWarning(state.status !== "saved");
  return {
    state,
    change: useCallback((document) => controller.current?.change(document), []),
    flush: useCallback(() => controller.current?.flush() ?? Promise.resolve(true), []),
    revision: useCallback(() => revision.current, []),
    adopt: useCallback((next) => {
      revision.current = next;
      controller.current?.reset();
    }, []),
  };
}

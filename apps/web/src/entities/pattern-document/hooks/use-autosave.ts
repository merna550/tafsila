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
import type { OpenedPatternDocument } from "./use-pattern-documents";

/** What the server holds, as far as this page knows. */
export interface StoredState {
  /** The revision the next save is based on. */
  readonly revision: number;
  /** Whether the stored drawing may already be marked as edited by hand. */
  readonly isDetached: boolean;
}

/** Holds the stored state. A holder, not the query cache: another tab must never move it. */
export interface StoredHolder {
  /** The newest state this page knows. */
  current: StoredState;
}

/** A stored document as it was read. */
export type StoredDocument = Pick<OpenedPatternDocument, "revision" | "document">;

/**
 * Whether a drawing was changed by hand.
 *
 * @param document - The document.
 * @returns True for an engine pattern whose lines were changed.
 */
function isDetached({ origin }: PatternDocument): boolean {
  return origin.kind === "engine" && origin.detached;
}

/**
 * What the page knows after reading a document.
 *
 * @param stored - The document as it was read.
 * @returns Its stored state.
 */
function stateOf({ revision, document }: StoredDocument): StoredState {
  return { revision, isDetached: isDetached(document) };
}

/**
 * Builds the function that sends one document and moves the revision on. Undoing every edit gives back a drawing that is
 * not marked as edited; the server refuses to take the mark off (ADR-549), so once sent it stays on what is sent.
 *
 * @param id - Document id.
 * @param stored - Where the stored state is kept.
 * @param onSaved - Told about each stored document.
 * @returns The save function of the autosave controller.
 */
export function createDocumentSave(
  id: string,
  stored: StoredHolder,
  onSaved: (result: SavePatternDocumentResult) => void,
): (document: PatternDocument) => Promise<void> {
  return async (document) => {
    const { revision: baseRevision, isDetached: wasDetached } = stored.current;
    const { origin } = document;
    const isMarkLost = wasDetached && origin.kind === "engine" && !origin.detached;
    // Kept before the answer: a save whose answer is lost may still be stored.
    stored.current = { revision: baseRevision, isDetached: wasDetached || isDetached(document) };
    const result = await apiRequest(`/pattern-documents/${id}`, {
      method: "PUT",
      body: {
        document: isMarkLost ? { ...document, origin: { ...origin, detached: true } } : document,
        baseRevision,
      },
      schema: savePatternDocumentResultSchema,
    });
    // A restore may have moved the page on while this answer was on its way.
    if (stored.current.revision === baseRevision)
      stored.current = { ...stored.current, revision: result.revision };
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

/**
 * Saves at once when the internet is back, instead of waiting for the next try.
 *
 * @param flush - Sends what is unsaved.
 * @returns Stops listening.
 */
export function flushWhenOnline(flush: () => Promise<boolean>): () => void {
  /**
   * Sends unsaved work.
   *
   * @returns Nothing.
   */
  const onOnline = (): void => void flush();
  window.addEventListener("online", onOnline);
  return () => window.removeEventListener("online", onOnline);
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
  /** Tells that the page goes on from another stored state (after a restore or a conflict). Unsent edits are dropped. */
  readonly adopt: (stored: StoredDocument) => void;
}

/**
 * Saves the open document. Unsent edits live in the page only, so the browser asks before it is closed.
 * Give the component that calls it `key={id}`: each document needs its own revision.
 *
 * @param opened - The document as it was opened.
 * @returns The state and the controls.
 */
export function useAutosave({ id, ...opened }: StoredDocument & { readonly id: string }): AutosaveResult {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AutosaveState>({ status: "saved" });
  const stored = useRef(stateOf(opened));
  const controller = useRef<Autosave<PatternDocument> | null>(null);

  useEffect(() => {
    let versionNo: number | undefined;
    const save = createDocumentSave(id, stored, (result) => {
      void queryClient.invalidateQueries({ queryKey: patternDocumentKeys.lists });
      if (result.lastVersionNo === versionNo) return;
      versionNo = result.lastVersionNo;
      void queryClient.invalidateQueries({ queryKey: patternDocumentKeys.versions(id) });
    });
    const autosave = createAutosave({ save, onState: setState });
    controller.current = autosave;
    const stops = [flushWhenHidden(autosave.flush), flushWhenOnline(autosave.flush)];
    return () => {
      for (const stop of stops) stop();
      void autosave.flush().finally(autosave.dispose);
    };
  }, [id, queryClient]);

  useLeaveWarning(state.status !== "saved");
  return {
    state,
    change: useCallback((document) => controller.current?.change(document), []),
    flush: useCallback(() => controller.current?.flush() ?? Promise.resolve(true), []),
    revision: useCallback(() => stored.current.revision, []),
    adopt: useCallback((next) => {
      stored.current = stateOf(next);
      controller.current?.reset();
    }, []),
  };
}

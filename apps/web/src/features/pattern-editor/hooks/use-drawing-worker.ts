"use client";
/** Hook that keeps the cut lines and the report in step with the document: the worker draws what changed. */
import type { DocumentPiece, PatternDocument } from "@tafsila/schemas";
import { useEffect } from "react";
import { clientApiError } from "@/shared/api";
import { useApiErrorHandler } from "@/shared/error-display";
import { useDebouncedValue } from "@/shared/hooks/use-debounced-value";
import type { EditorClient } from "@/shared/pattern-editor";
import { hasSameDrawing } from "../model/editor-state";
import type { EditorState } from "../model/store-types";
import { useEditorStore } from "./use-editor-store";

/**
 * Asks for each piece whose lines changed since it was last asked for; during a drag that is the piece under the
 * pointer. The worker keeps only the newest request of a piece.
 *
 * @param run - Sends a request to the worker.
 * @returns A listener for the store.
 */
function pieceFollower(run: EditorClient["run"]): (state: EditorState) => void {
  let asked = new Map<string, DocumentPiece>();
  let askedFor: PatternDocument | null = null;
  return ({ history, opened, draft, setDrawing }) => {
    if (!history || !opened) return;
    if (opened !== askedFor) {
      askedFor = opened;
      asked = new Map(opened.pieces.map((piece) => [piece.id, piece]));
    }
    for (const piece of (draft?.doc ?? history.present).pieces) {
      if (hasSameDrawing(asked.get(piece.id), piece)) continue;
      asked.set(piece.id, piece);
      void run("finish", { doc: { ...history.present, pieces: [piece], lines: [] } }).then((outcome) => {
        if ("ok" in outcome && outcome.ok) setDrawing(outcome.answer.piece);
      });
    }
  };
}

/**
 * Starts both jobs while the screen is open.
 *
 * @param run - Sends a request to the worker.
 */
export function useDrawingWorker(run: EditorClient["run"]): void {
  const handleError = useApiErrorHandler();
  useEffect(() => useEditorStore.subscribe(pieceFollower(run)), [run]);
  const doc = useDebouncedValue(useEditorStore((state) => state.history?.present));
  useEffect(() => {
    const { history, setCheck } = useEditorStore.getState();
    // The report of the untouched drawing came with it.
    if (!doc || !history || history.past.length + history.future.length === 0) return;
    void run("check", { doc }).then((outcome) => {
      if ("stale" in outcome) return;
      if (outcome.ok) setCheck(outcome.answer);
      else handleError(clientApiError("unknown"));
    });
  }, [doc, run, handleError]);
}

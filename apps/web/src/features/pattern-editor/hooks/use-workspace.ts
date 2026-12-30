"use client";
/** Hook that joins the menus with the canvas, the dialogs and the way out (issue #550). */
import { useCallback, useRef, useState, type RefObject } from "react";
import type { ViewerTarget } from "@/features/pattern-viewer";
import { useRouter } from "@/shared/i18n";
import type { CanvasHandle, EditorTheme } from "../model/types";
import type { DocumentStorage } from "../model/document-storage";
import type { MenuActions } from "./use-editor-menus";
import { useEditorStore } from "./use-editor-store";
import { useNodeActions } from "./use-node-actions";

/** The dialogs of the editor. */
type DialogName =
  | "draw"
  | "export"
  | "guide"
  | "leave"
  | "more"
  | "pieces"
  | "problems"
  | "properties"
  | "shortcuts"
  | "versions";

/** The open state of one dialog. */
export interface DialogState {
  /** Whether it is open. */
  readonly open: boolean;
  /** Opens or closes it. */
  readonly onOpenChange: (open: boolean) => void;
}

/** What the workspace renders with. */
export interface Workspace {
  /** Attached to the canvas. */
  readonly canvas: RefObject<CanvasHandle | null>;
  /** Attached to the measurements in the start panel. */
  readonly variablesRef: RefObject<HTMLDivElement | null>;
  /** Gives the open state of a dialog. */
  readonly dialogState: (name: DialogName) => DialogState;
  /** What the menus call. */
  readonly actions: MenuActions;
  /** Open state of the question about the two drawings of a conflict. */
  readonly conflictState: DialogState;
  /** Goes back to the version without asking. */
  readonly leave: () => void;
  /** Chooses what a row of the report points at and shows it. */
  readonly reveal: (targets: readonly ViewerTarget[]) => void;
}

/**
 * Builds the actions of one open editor. A conflict opens its question by itself, in front of any other dialog.
 *
 * @param input - The way back, the look and the stored document.
 * @param input.backHref - Where leaving goes.
 * @param input.look - The look and what changes it.
 * @param input.storage - Saves the drawing.
 * @returns The refs, the dialogs and the actions.
 */
export function useWorkspace(input: {
  readonly backHref: string;
  readonly look: readonly [EditorTheme, (theme: EditorTheme) => void];
  readonly storage: Pick<DocumentStorage, "save" | "status">;
}): Workspace {
  const router = useRouter();
  const canvas = useRef<CanvasHandle>(null);
  const variablesRef = useRef<HTMLDivElement>(null);
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const { save, status } = input.storage;
  const [isPutOff, setIsPutOff] = useState(false);
  const isConflict = status === "conflict";
  // The next conflict asks again.
  if (isPutOff && !isConflict) setIsPutOff(false);
  const isAsking = isConflict && !isPutOff;
  // Saved after all, or the question about the two drawings comes first.
  if (dialog === "leave" && (isAsking || status === "saved")) setDialog(null);
  const saveNow = useCallback(() => {
    // During a conflict nothing can be saved before the question is answered, so it is asked again.
    setIsPutOff(false);
    void save();
  }, [save]);
  const nodeActions = useNodeActions();
  /**
   * Goes back to the version.
   *
   * @returns Nothing.
   */
  const leave = (): void => router.push(input.backHref);
  return {
    canvas,
    variablesRef,
    dialogState: (name) => ({
      open: dialog === name && !isAsking,
      onOpenChange: (open) => setDialog(open ? name : null),
    }),
    conflictState: { open: isAsking, onOpenChange: (open) => setIsPutOff(!open) },
    actions: {
      ...nodeActions,
      save: saveNow,
      openVersions: () => setDialog("versions"),
      openExport: () => setDialog("export"),
      leave: () => void save().then((isSaved) => (isSaved ? leave() : setDialog("leave"))),
      zoomIn: () => canvas.current?.zoomIn(),
      zoomOut: () => canvas.current?.zoomOut(),
      fitAll: () => canvas.current?.fitAll(),
      fitPiece: () => canvas.current?.fitPieces([useEditorStore.getState().selection?.pieceId ?? ""]),
      openProblems: () => setDialog("problems"),
      showVariables: () => variablesRef.current?.scrollIntoView(),
      openShortcuts: () => setDialog("shortcuts"),
      openAddGuide: () => setDialog("guide"),
      newPiece: () => useEditorStore.getState().setTool("polygon"),
      setTheme: input.look[1],
    },
    leave,
    reveal([first, ...rest]) {
      if (!first) return;
      const { pieceId, edgeId } = first;
      useEditorStore.getState().select(edgeId === undefined ? { pieceId } : { pieceId, edgeId });
      canvas.current?.fitPieces([pieceId, ...rest.map((target) => target.pieceId)]);
    },
  };
}

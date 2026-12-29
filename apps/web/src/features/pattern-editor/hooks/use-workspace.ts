"use client";
/** Hook that joins the menus with the canvas, the dialogs and the way out (issue #550). */
import { useRef, useState, type RefObject } from "react";
import type { ViewerTarget } from "@/features/pattern-viewer";
import { useLeaveWarning } from "@/shared/hooks/use-leave-warning";
import { useRouter } from "@/shared/i18n";
import { isDirty } from "../model/editor-state";
import type { CanvasHandle, EditorTheme } from "../model/types";
import type { MenuActions } from "./use-editor-menus";
import { useEditorStore } from "./use-editor-store";
import { useNodeActions } from "./use-node-actions";

/** The dialogs of the editor. */
type DialogName = "export" | "leave" | "problems" | "shortcuts";

/** The open state of one dialog. */
interface DialogState {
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
  /** Whether there are edits nobody saved. */
  readonly isUnsaved: boolean;
  /** Goes back to the version without asking. */
  readonly leave: () => void;
  /** Chooses what a row of the report points at and shows it. */
  readonly reveal: (targets: readonly ViewerTarget[]) => void;
}

/**
 * Builds the actions of one open editor, and asks before the page is closed with unsaved edits.
 *
 * @param input - The way back and the look.
 * @param input.backHref - Where leaving goes.
 * @param input.look - The look and what changes it.
 * @returns The refs, the dialogs and the actions.
 */
export function useWorkspace(input: {
  readonly backHref: string;
  readonly look: readonly [EditorTheme, (theme: EditorTheme) => void];
}): Workspace {
  const router = useRouter();
  const canvas = useRef<CanvasHandle>(null);
  const variablesRef = useRef<HTMLDivElement>(null);
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const isUnsaved = useEditorStore((state) => isDirty(state.history, state.opened));
  const nodeActions = useNodeActions();
  useLeaveWarning(isUnsaved);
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
      open: dialog === name,
      onOpenChange: (open) => setDialog(open ? name : null),
    }),
    actions: {
      ...nodeActions,
      openExport: () => setDialog("export"),
      leave: () => (isUnsaved ? setDialog("leave") : leave()),
      zoomIn: () => canvas.current?.zoomIn(),
      zoomOut: () => canvas.current?.zoomOut(),
      fitAll: () => canvas.current?.fitAll(),
      fitPiece: () => canvas.current?.fitPieces([useEditorStore.getState().selection?.pieceId ?? ""]),
      openProblems: () => setDialog("problems"),
      showVariables: () => variablesRef.current?.scrollIntoView(),
      openShortcuts: () => setDialog("shortcuts"),
      setTheme: input.look[1],
    },
    isUnsaved,
    leave,
    reveal([first, ...rest]) {
      if (!first) return;
      const { pieceId, edgeId } = first;
      useEditorStore.getState().select(edgeId === undefined ? { pieceId } : { pieceId, edgeId });
      canvas.current?.fitPieces([pieceId, ...rest.map((target) => target.pieceId)]);
    },
  };
}

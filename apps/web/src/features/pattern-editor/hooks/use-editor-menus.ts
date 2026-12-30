"use client";
/** Hook that builds the entries of the menu bar (issue #550). */
import type { MenuButtonItem } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import type { EditorMenu, EditorTheme } from "../model/types";
import { removeCommand } from "../model/editor-state";
import { useEditorStore } from "./use-editor-store";
import { useHistoryControls } from "./use-history-controls";
import type { NodeActions } from "./use-node-actions";

/** What the entries call outside the store. */
export interface MenuActions extends NodeActions {
  /** Saves now. */
  readonly save: () => void;
  /** Opens the versions of the drawing. */
  readonly openVersions: () => void;
  /** Opens the export dialog. */
  readonly openExport: () => void;
  /** Saves and goes back to the version; asks when saving failed. */
  readonly leave: () => void;
  /** Zooms in one step. */
  readonly zoomIn: () => void;
  /** Zooms out one step. */
  readonly zoomOut: () => void;
  /** Shows every piece. */
  readonly fitAll: () => void;
  /** Shows the chosen piece. */
  readonly fitPiece: () => void;
  /** Opens the report. */
  readonly openProblems: () => void;
  /** Goes to the measurements in the start panel. */
  readonly showVariables: () => void;
  /** Opens the list of shortcuts. */
  readonly openShortcuts: () => void;
  /** Asks for the place of a new guide. */
  readonly openAddGuide: () => void;
  /** Starts to draw a piece. */
  readonly newPiece: () => void;
  /** Changes the look. */
  readonly setTheme: (theme: EditorTheme) => void;
}

/** Translator of `patternEditor.menu`. */
type Translate = ReturnType<typeof useTranslations<"patternEditor.menu">>;

/**
 * The Edit menu.
 *
 * @param t - The translator.
 * @param actions - The actions.
 * @returns Its entries.
 */
function useEditItems(t: Translate, actions: MenuActions): MenuButtonItem[] {
  const { canUndo, canRedo, undo, redo } = useHistoryControls();
  const selection = useEditorStore((state) => state.selection);
  const { select } = useEditorStore.getState();
  const hasNode = selection?.nodeId !== undefined;
  return [
    { key: "undo", label: t("undo"), shortcut: "Ctrl+Z", disabled: !canUndo, onSelect: undo },
    { key: "redo", label: t("redo"), shortcut: "Ctrl+Shift+Z", disabled: !canRedo, onSelect: redo },
    {
      key: "add",
      label: t("addNode"),
      disabled: !hasNode,
      onSelect: actions.addNodeAfter,
      startsGroup: true,
    },
    {
      key: "remove",
      label: t(hasNode ? "removeNode" : "removeChosen"),
      shortcut: "Delete",
      disabled: removeCommand(selection) === null,
      onSelect: () => {
        actions.removeChosen();
      },
    },
    {
      key: "deselect",
      label: t("deselect"),
      shortcut: "Esc",
      disabled: !selection,
      onSelect: () => select(null),
      startsGroup: true,
    },
  ];
}

/**
 * The View menu.
 *
 * @param t - The translator.
 * @param actions - The actions.
 * @param theme - The look in use.
 * @returns Its entries.
 */
function useViewItems(t: Translate, actions: MenuActions, theme: EditorTheme): MenuButtonItem[] {
  const { isGridOn, isSnapOn, areGuidesOn, selection, toggle } = useEditorStore();
  const isDark = theme === "dark";
  return [
    { key: "in", label: t("zoomIn"), shortcut: "+", onSelect: actions.zoomIn },
    { key: "out", label: t("zoomOut"), shortcut: "-", onSelect: actions.zoomOut },
    { key: "all", label: t("fitAll"), shortcut: "0", onSelect: actions.fitAll },
    {
      key: "piece",
      label: t("fitPiece"),
      disabled: selection?.pieceId === undefined,
      onSelect: actions.fitPiece,
    },
    {
      key: "grid",
      label: t("grid"),
      checked: isGridOn,
      onSelect: () => toggle("isGridOn"),
      startsGroup: true,
    },
    { key: "snap", label: t("snap"), checked: isSnapOn, onSelect: () => toggle("isSnapOn") },
    { key: "guides", label: t("guides"), checked: areGuidesOn, onSelect: () => toggle("areGuidesOn") },
    { key: "addGuide", label: t("addGuide"), onSelect: actions.openAddGuide },
    {
      key: "dark",
      label: t("dark"),
      checked: isDark,
      onSelect: () => actions.setTheme(isDark ? "light" : "dark"),
      startsGroup: true,
    },
  ];
}

/**
 * Builds the menus in the order of the board.
 *
 * @param actions - What the entries call.
 * @param theme - The look in use.
 * @returns The menus.
 */
export function useEditorMenus(actions: MenuActions, theme: EditorTheme): readonly EditorMenu[] {
  const t = useTranslations("patternEditor.menu");
  const editItems = useEditItems(t, actions);
  const viewItems = useViewItems(t, actions, theme);
  return [
    {
      key: "file",
      items: [
        { key: "save", label: t("save"), shortcut: "Ctrl+S", onSelect: actions.save },
        { key: "versions", label: t("versions"), onSelect: actions.openVersions },
        { key: "export", label: t("export"), onSelect: actions.openExport },
        { key: "leave", label: t("leave"), onSelect: actions.leave, startsGroup: true },
      ],
    },
    { key: "edit", items: editItems },
    { key: "view", items: viewItems },
    {
      key: "pattern",
      items: [
        { key: "check", label: t("check"), onSelect: actions.openProblems },
        { key: "new", label: t("newPiece"), onSelect: actions.newPiece },
      ],
    },
    {
      key: "measurements",
      items: [{ key: "show", label: t("showVariables"), onSelect: actions.showVariables }],
    },
    { key: "help", items: [{ key: "keys", label: t("shortcuts"), onSelect: actions.openShortcuts }] },
  ];
}

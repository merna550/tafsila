"use client";
/** The open editor: menus, tools, panels, canvas, status bar and dialogs around one document (issue #550). */
import type { PatternDocument } from "@tafsila/schemas";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, type ReactElement } from "react";
import { documentExportSource, ExportDialog, type ExportSource } from "@/features/pattern-export";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import type { DocumentStorage } from "./hooks/use-document-storage";
import { useCanEdit } from "./hooks/use-can-edit";
import { useEditorKeys } from "./hooks/use-editor-keys";
import { useFirstEditNotice } from "./hooks/use-first-edit-notice";
import { useWorkspace, type Workspace } from "./hooks/use-workspace";
import { useEditorMenus, type MenuActions } from "./hooks/use-editor-menus";
import { useEditorStore } from "./hooks/use-editor-store";
import { useHistoryControls } from "./hooks/use-history-controls";
import { isEditedByHand } from "./model/editor-state";
import type { EditorTheme } from "./model/types";
import type { VariableRow } from "./model/variables";
import { EditorCanvas } from "./EditorCanvas";
import { ConflictDialog } from "./components/ConflictDialog";
import { LeaveDialog, ProblemsSheet, ShortcutsDialog } from "./components/EditorDialogs";
import { EditorMenuBar } from "./components/EditorMenuBar";
import { EditorStatusBar } from "./components/EditorStatusBar";
import { EditorToolbar } from "./components/EditorToolbar";
import { PieceBrowser } from "./components/PieceBrowser";
import { PropertiesPanel } from "./components/PropertiesPanel";
import { SaveNotice } from "./components/SaveStatus";
import { VersionsSheet } from "./components/VersionsSheet";

/** Props of {@link EditorWorkspace}. */
interface EditorWorkspaceProps {
  /** The document. */
  readonly doc: PatternDocument;
  /** The version it was opened from: what an export prints. */
  readonly source: ExportSource;
  /** Whether another engine than the one of the version drew the document. */
  readonly isEngineOther: boolean;
  /** The measurements of the version. */
  readonly variables: readonly VariableRow[];
  /** Where leaving goes. */
  readonly backHref: string;
  /** The stored document. */
  readonly storage: DocumentStorage;
  /** The look, and what changes it. */
  readonly look: readonly [EditorTheme, (theme: EditorTheme) => void];
}

/**
 * The two rows of controls, joined with the state of the editor.
 *
 * @param props - The title, the look, the stored document and what the menus call.
 * @returns The menu bar and the toolbar.
 */
function EditorControls({
  title,
  isEdited,
  actions,
  storage,
  theme,
}: Readonly<{
  title: string;
  isEdited: boolean;
  actions: MenuActions;
  storage: DocumentStorage;
  theme: EditorTheme;
}>): ReactElement {
  const history = useHistoryControls();
  const menus = useEditorMenus(actions, theme);
  const { tool, setTool, isSnapOn, toggleSnap, isGridOn, toggleGrid } = useEditorStore();
  return (
    <>
      <EditorMenuBar
        title={title}
        isEdited={isEdited}
        menus={menus}
        history={history}
        saveStatus={storage.status}
        versionCount={storage.versions.data?.length}
        onVersions={actions.openVersions}
        onLeave={actions.leave}
        onExport={actions.openExport}
        theme={theme}
        onTheme={actions.setTheme}
      />
      <EditorToolbar {...{ tool, setTool, isSnapOn, toggleSnap, isGridOn, toggleGrid }} />
    </>
  );
}

/**
 * The canvas between its two panels, joined with the state of the editor.
 *
 * @param props - The document, how it is saved, the measurements and the refs.
 * @returns The middle of the screen.
 */
function EditorBody({
  doc,
  variables,
  actions,
  canvas,
  variablesRef,
  storage,
  conflictState,
}: Readonly<
  Pick<EditorWorkspaceProps, "doc" | "variables" | "storage"> &
    Pick<Workspace, "actions" | "canvas" | "variablesRef" | "conflictState">
>): ReactElement {
  const canEdit = useCanEdit();
  const onKey = useEditorKeys(canEdit, actions);
  const selection = useEditorStore((state) => state.selection);
  const hidden = useEditorStore((state) => state.hidden);
  const drawing = useEditorStore((state) => state.drawings[state.selection?.pieceId ?? ""]);
  const { select, toggleHidden, run } = useEditorStore.getState();
  return (
    <div className="flex min-h-0 flex-1">
      <PieceBrowser
        doc={doc}
        variables={variables}
        variablesRef={variablesRef}
        selectedId={selection?.pieceId}
        hidden={hidden}
        onSelect={(pieceId) => select({ pieceId })}
        onToggleHidden={toggleHidden}
        onReveal={(pieceId) => canvas.current?.fitPieces([pieceId])}
      />
      <main className="relative flex min-w-0 flex-1">
        <EditorCanvas ref={canvas} doc={doc} canEdit={canEdit} onKey={onKey} />
        <SaveNotice
          status={storage.status}
          error={storage.error}
          onSave={actions.save}
          onSettle={() => conflictState.onOpenChange(true)}
        />
      </main>
      <PropertiesPanel doc={doc} selection={selection} drawing={drawing} run={run} />
    </div>
  );
}

/**
 * Renders the workspace.
 *
 * @param props - The document, its version and the look.
 * @returns The rows of the screen.
 */
export function EditorWorkspace(props: Readonly<EditorWorkspaceProps>): ReactElement {
  const { doc, source, storage, variables } = props;
  const t = useTranslations("patternEditor");
  const dir = DIRECTION[useLocale() as AppLocale];
  const { dialogState, leave, reveal, ...workspace } = useWorkspace(props);
  useFirstEditNotice(doc);
  const pieceId = useEditorStore((state) => state.selection?.pieceId);
  const check = useEditorStore((state) => state.check);
  const problems = (check?.report.checks ?? []).filter(({ status }) => status !== "pass").length;
  const { title, versionNo } = source.meta;
  const exportSource = useMemo(
    () => documentExportSource(source, doc, t("editedTitle", { title })),
    [source, doc, t, title],
  );
  return (
    <>
      <EditorControls
        title={t("title", { title, n: versionNo })}
        isEdited={isEditedByHand(doc)}
        actions={workspace.actions}
        storage={storage}
        theme={props.look[0]}
      />
      <p className="bg-primary-soft px-4 py-2 text-sm text-text lg:hidden" data-testid="editor-view-only">
        {t("viewOnly")}
      </p>
      <EditorBody doc={doc} variables={variables} storage={storage} {...workspace} />
      <EditorStatusBar
        doc={doc}
        pieceId={pieceId}
        problems={problems}
        isEngineOther={props.isEngineOther}
        saveStatus={storage.status}
        onOpenProblems={workspace.actions.openProblems}
      />
      <ExportDialog {...dialogState("export")} source={exportSource} dir={dir} />
      <ProblemsSheet {...dialogState("problems")} check={check} onReveal={reveal} />
      <ShortcutsDialog {...dialogState("shortcuts")} />
      <VersionsSheet {...dialogState("versions")} storage={storage} />
      <ConflictDialog {...workspace.conflictState} {...storage} />
      <LeaveDialog {...dialogState("leave")} onLeave={leave} />
    </>
  );
}

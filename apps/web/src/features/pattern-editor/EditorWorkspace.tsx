"use client";
/** The open editor: bars, tools, panels, canvas and dialogs around one document, on a wide screen or a phone (issue #550). */
import { freeId } from "@tafsila/pattern-document";
import type { DocumentGuide, PatternDocument } from "@tafsila/schemas";
import { useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { ExportSource } from "@/features/pattern-export";
import type { DocumentStorage } from "./model/document-storage";
import { useDownloadCopy } from "./hooks/use-download-copy";
import { useEditorKeys } from "./hooks/use-editor-keys";
import { useEditorNotice } from "./hooks/use-editor-notice";
import { useFirstEditNotice } from "./hooks/use-first-edit-notice";
import { useIsWide } from "./hooks/use-is-wide";
import { useSteady } from "./hooks/use-steady";
import { useWorkspace, type Workspace } from "./hooks/use-workspace";
import { useEditorMenus, type MenuActions } from "./hooks/use-editor-menus";
import { useEditorStore } from "./hooks/use-editor-store";
import { useHistoryControls } from "./hooks/use-history-controls";
import { isEditedByHand } from "./model/editor-state";
import type { EditorTheme } from "./model/types";
import type { VariableRow } from "./model/variables";
import { EditorCanvas } from "./EditorCanvas";
import { EditorPanel, PhoneControls, PhoneTop } from "./EditorPhone";
import { ConflictDialog } from "./components/ConflictDialog";
import { DrawBar } from "./components/DrawBar";
import { LeaveDialog, ProblemsSheet, ShortcutsDialog } from "./components/EditorDialogs";
import { EditorExportDialog } from "./EditorExportDialog";
import { EditorMenuBar } from "./components/EditorMenuBar";
import { EditorStatusBar } from "./components/EditorStatusBar";
import { EditorToolbar } from "./components/EditorToolbar";
import { GuideDialog } from "./components/GuideDialog";
import { SaveNotice } from "./components/SaveStatus";
import { VersionsSheet } from "./components/VersionsSheet";

/** Props of {@link EditorWorkspace}. */
interface EditorWorkspaceProps {
  /** The document. */
  readonly doc: PatternDocument;
  /** What an export prints: the title, the version number and the client. */
  readonly source: Pick<ExportSource, "meta">;
  /** Whether another engine than the one of the version drew the document. */
  readonly isEngineOther: boolean;
  /** The measurements of the version; empty for a drawing without one. */
  readonly variables: readonly VariableRow[];
  /** Where leaving goes. */
  readonly backHref: string;
  /** The stored document. */
  readonly storage: DocumentStorage;
  /** The look, and what changes it. */
  readonly look: readonly [EditorTheme, (theme: EditorTheme) => void];
}

/** Props of {@link EditorControls}. */
interface EditorControlsProps {
  /** The design title with the version number. */
  readonly title: string;
  /** Whether the drawing was changed by hand. */
  readonly isEdited: boolean;
  /** What the menus call. */
  readonly actions: MenuActions;
  /** The stored document. */
  readonly storage: DocumentStorage;
  /** The look in use. */
  readonly theme: EditorTheme;
}

/**
 * The two rows of controls of a wide screen, joined with the state of the editor.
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
}: Readonly<EditorControlsProps>): ReactElement {
  const history = useHistoryControls();
  const menus = useEditorMenus(actions, theme);
  const { tool, setTool, isSnapOn, isGridOn, toggle } = useEditorStore();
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
      <EditorToolbar {...{ tool, setTool, isSnapOn, isGridOn, toggle }} />
    </>
  );
}

/**
 * The row of the drawing tools, joined with the state of the editor.
 *
 * @returns The row, or nothing unless a drawing tool is on.
 */
function DrawOptions(): ReactElement | null {
  const { sketch, isAutoClose, isSnapOn, isAngleStepOn, toggle, finishSketch, stepBack, setTool } =
    useEditorStore();
  if (!sketch) return null;
  return (
    <DrawBar
      tool={sketch.tool}
      hasPoints={sketch.points.length > 0}
      {...{ isAutoClose, isSnapOn, isAngleStepOn, toggle }}
      onFinish={() => finishSketch()}
      onBack={stepBack}
      onLeave={() => setTool("select")}
    />
  );
}

/** Props of {@link EditorBody}. */
interface EditorBodyProps
  extends
    Pick<EditorWorkspaceProps, "doc" | "variables" | "storage">,
    Pick<Workspace, "actions" | "canvas" | "variablesRef" | "conflictState"> {
  /** Whether there is room for the panels. */
  readonly isWide: boolean;
  /** Keeps the drawing on the device. */
  readonly onDownload: () => void;
}

/**
 * The canvas, between its two panels when there is room, with the line about saving above it.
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
  isWide,
  onDownload,
}: Readonly<EditorBodyProps>): ReactElement {
  const onKey = useEditorKeys(actions);
  const isDragging = useEditorStore(
    (state) => state.draft !== null || (state.sketch?.points.length ?? 0) > 0,
  );
  // The line moves the canvas, so it neither comes nor goes under a drag.
  const problem = useSteady(storage.problem, isDragging);
  const isConflict = useSteady(storage.status === "conflict", isDragging);
  const panel = { doc, variables, variablesRef, canvas };
  return (
    <div className="flex min-h-0 flex-1">
      {isWide ? (
        <aside className="flex w-64 shrink-0 flex-col overflow-y-auto border-e border-line bg-surface">
          <EditorPanel kind="pieces" {...panel} />
        </aside>
      ) : null}
      <main className="flex min-w-0 flex-1 flex-col">
        <SaveNotice
          problem={problem}
          isConflict={isConflict}
          onSave={actions.save}
          onDownload={onDownload}
          onSettle={() => conflictState.onOpenChange(true)}
        />
        <DrawOptions />
        <EditorCanvas ref={canvas} doc={doc} hasRulers={isWide} onKey={onKey} />
      </main>
      {isWide ? (
        <aside className="flex w-72 shrink-0 flex-col overflow-y-auto border-s border-line bg-surface xl:w-80">
          <EditorPanel kind="properties" {...panel} />
        </aside>
      ) : null}
    </div>
  );
}

/**
 * Adds a guide with its own id, chooses it and makes sure that guides are shown.
 *
 * @param guide - Its direction and place.
 */
function addGuide(guide: Omit<DocumentGuide, "id">): void {
  const { history, areGuidesOn, toggle, run, select } = useEditorStore.getState();
  if (!history) return;
  if (!areGuidesOn) toggle("areGuidesOn");
  const id = freeId("guide", new Set(history.present.guides.map((other) => other.id)));
  run({ type: "add-guide", payload: { guide: { ...guide, id } } });
  select({ guideId: id });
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
  const isWide = useIsWide();
  const { dialogState, leave, reveal, ...workspace } = useWorkspace(props);
  const { actions, canvas, variablesRef } = workspace;
  useFirstEditNotice(doc);
  useEditorNotice();
  const pieceId = useEditorStore((state) => state.selection?.pieceId);
  const check = useEditorStore((state) => state.check);
  const problems = (check?.report.checks ?? []).filter(({ status }) => status !== "pass").length;
  const { title, versionNo } = source.meta;
  const onDownload = useDownloadCopy(title, versionNo);
  const bar = { title: t("title", { title, n: versionNo }), isEdited: isEditedByHand(doc), actions, storage };
  const [theme] = props.look;
  return (
    <>
      {isWide ? (
        <EditorControls {...bar} theme={theme} />
      ) : (
        <PhoneTop {...bar} designTitle={title} doc={doc} />
      )}
      <EditorBody {...{ doc, variables, storage, isWide, onDownload }} {...workspace} />
      {isWide ? (
        <EditorStatusBar
          doc={doc}
          pieceId={pieceId}
          problems={problems}
          isEngineOther={props.isEngineOther}
          saveStatus={storage.status}
          onOpenProblems={actions.openProblems}
        />
      ) : (
        <PhoneControls {...{ doc, variables, variablesRef, canvas, actions, theme, dialogState }} />
      )}
      <EditorExportDialog {...dialogState("export")} source={source} doc={doc} />
      <GuideDialog {...dialogState("guide")} onAdd={addGuide} />
      <ProblemsSheet {...dialogState("problems")} check={check} onReveal={reveal} />
      <ShortcutsDialog {...dialogState("shortcuts")} />
      <VersionsSheet {...dialogState("versions")} storage={storage} isWide={isWide} />
      <ConflictDialog {...workspace.conflictState} {...storage} isWide={isWide} />
      <LeaveDialog {...dialogState("leave")} onLeave={leave} onSave={actions.save} onDownload={onDownload} />
    </>
  );
}

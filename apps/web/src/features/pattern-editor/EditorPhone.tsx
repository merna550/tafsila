"use client";
/** The parts of the editor that a phone shows as a short bar, a toolbar and sheets (issue #550, board `EditorMobile`). */
import type { PatternDocument } from "@tafsila/schemas";
import { Sheet, useToast } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement, RefObject } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { useEditorMenus, type MenuActions } from "./hooks/use-editor-menus";
import { useEditorStore } from "./hooks/use-editor-store";
import { useHistoryControls } from "./hooks/use-history-controls";
import type { Workspace } from "./hooks/use-workspace";
import type { DocumentStorage } from "./model/document-storage";
import { phoneMenuGroups } from "./model/phone-menu";
import type { CanvasHandle, EditorTheme, EditorTool } from "./model/types";
import type { VariableRow } from "./model/variables";
import { DrawSheet } from "./components/phone/DrawSheet";
import { MoreSheet } from "./components/phone/MoreSheet";
import { PhoneBar } from "./components/phone/PhoneBar";
import { PhoneToolbar } from "./components/phone/PhoneToolbar";
import { LayerPanel } from "./components/LayerPanel";
import { PieceBrowser } from "./components/PieceBrowser";
import { PropertiesPanel } from "./components/PropertiesPanel";

/** What the two panels show. */
interface PanelProps {
  /** The document. */
  readonly doc: PatternDocument;
  /** The measurements of the version. */
  readonly variables: readonly VariableRow[];
  /** Attached to the measurements. */
  readonly variablesRef: RefObject<HTMLDivElement | null>;
  /** The canvas, to show a piece on it. */
  readonly canvas: RefObject<CanvasHandle | null>;
}

/**
 * The Layers tab, joined with the state of the editor.
 *
 * @param props - Component props.
 * @param props.doc - The document.
 * @returns The tab.
 */
function Layers({ doc }: Readonly<Pick<PanelProps, "doc">>): ReactElement {
  const { run, activeLayerId, setActiveLayer, ...view } = useEditorStore();
  return <LayerPanel {...{ doc, run, view }} activeId={activeLayerId} onActive={setActiveLayer} />;
}

/**
 * The content of one panel, joined with the state of the editor: beside the canvas, or in a sheet on a phone.
 *
 * @param props - What it shows; `onPicked` is called after a piece was chosen, and then the canvas also shows it large.
 * @returns The list of pieces, or the numbers of what is chosen.
 */
export function EditorPanel({
  kind,
  doc,
  variables,
  variablesRef,
  canvas,
  onPicked,
}: Readonly<PanelProps & { kind: "pieces" | "properties"; onPicked?: () => void }>): ReactElement {
  const selection = useEditorStore((state) => state.selection);
  const hidden = useEditorStore((state) => state.hidden);
  const drawing = useEditorStore((state) => state.drawings[state.selection?.pieceId ?? ""]);
  const sketch = useEditorStore((state) => state.sketch);
  const { select, toggleHidden, run, addPoint, setTool } = useEditorStore.getState();
  if (kind === "properties")
    return (
      <PropertiesPanel {...{ doc, selection, drawing, sketch, run }} onAddPoint={(at) => addPoint({ at })} />
    );
  /**
   * Shows a piece large.
   *
   * @param pieceId - The piece.
   * @returns Nothing.
   */
  const reveal = (pieceId: string): void => canvas.current?.fitPieces([pieceId]);
  return (
    <PieceBrowser
      doc={doc}
      variables={variables}
      variablesRef={variablesRef}
      selectedId={selection?.pieceId}
      hidden={hidden}
      onSelect={(pieceId) => {
        select({ pieceId });
        if (!onPicked) return;
        reveal(pieceId);
        onPicked();
      }}
      layers={<Layers doc={doc} />}
      onNewPiece={() => {
        setTool("polygon");
        onPicked?.();
      }}
      onToggleHidden={toggleHidden}
      onReveal={reveal}
    />
  );
}

/** Props of {@link PhoneTop}. */
interface PhoneTopProps {
  /** The document. */
  readonly doc: PatternDocument;
  /** The design title with the version number, shown while no piece is chosen. */
  readonly title: string;
  /** The design title alone. */
  readonly designTitle: string;
  /** Whether the drawing was changed by hand. */
  readonly isEdited: boolean;
  /** The stored document. */
  readonly storage: Pick<DocumentStorage, "status">;
  /** What the way back calls. */
  readonly actions: Pick<MenuActions, "leave">;
}

/**
 * The top row, joined with the state of the editor. It names the chosen piece, because the panel is closed.
 *
 * @param props - The titles, the document and how saving goes.
 * @returns The row.
 */
export function PhoneTop({
  doc,
  title,
  designTitle,
  isEdited,
  storage,
  actions,
}: Readonly<PhoneTopProps>): ReactElement {
  const t = useTranslations("patternEditor");
  const locale = useLocale() as AppLocale;
  const history = useHistoryControls();
  const pieceId = useEditorStore((state) => state.selection?.pieceId);
  const piece = doc.pieces.find((p) => p.id === pieceId);
  return (
    <PhoneBar
      title={piece ? t("phone.title", { title: designTitle, piece: piece.name[locale] }) : title}
      isEdited={isEdited}
      saveStatus={storage.status}
      history={history}
      onLeave={actions.leave}
    />
  );
}

/** Props of {@link PhoneControls}. */
interface PhoneControlsProps extends PanelProps, Pick<Workspace, "actions" | "dialogState"> {
  /** The look in use. */
  readonly theme: EditorTheme;
}

/**
 * The toolbar under the canvas and the sheets it opens.
 *
 * @param props - What the panels show and what the entries call.
 * @returns The toolbar and its sheets.
 */
export function PhoneControls({
  actions,
  dialogState,
  theme,
  ...panel
}: Readonly<PhoneControlsProps>): ReactElement {
  const t = useTranslations("patternEditor");
  const dir = DIRECTION[useLocale() as AppLocale];
  const { showToast } = useToast();
  const { tool, setTool } = useEditorStore();
  const groups = phoneMenuGroups(useEditorMenus(actions, theme));
  const pieces = dialogState("pieces");
  const properties = dialogState("properties");
  const draw = dialogState("draw");
  /**
   * Changes the tool. Nodes and a turn belong to something chosen, so without it the page says what to do first.
   *
   * @param next - The tool.
   */
  const pickTool = (next: EditorTool): void => {
    setTool(next);
    const { selection } = useEditorStore.getState();
    const isReady = next === "rotate" ? selection?.pieceId !== undefined : selection !== null;
    if ((next === "nodes" || next === "rotate") && !isReady)
      showToast({ title: t("phone.pickPiece"), tone: "info" });
  };
  const sheet = { side: "bottom", dir, closeLabel: t("phone.close") } as const;
  return (
    <>
      <PhoneToolbar
        tool={tool}
        onTool={pickTool}
        onDraw={() => draw.onOpenChange(true)}
        onMeasure={() => showToast({ title: t("soon", { name: t("tools.measure") }), tone: "info" })}
        onLayers={() => pieces.onOpenChange(true)}
        onMore={() => dialogState("more").onOpenChange(true)}
      />
      <Sheet {...sheet} {...pieces} title={t("phone.piecesTitle")}>
        <EditorPanel kind="pieces" {...panel} onPicked={() => pieces.onOpenChange(false)} />
      </Sheet>
      <DrawSheet {...draw} tool={tool} onTool={pickTool} />
      <Sheet {...sheet} {...properties} title={t("phone.properties")}>
        <EditorPanel kind="properties" {...panel} />
      </Sheet>
      <MoreSheet
        {...dialogState("more")}
        groups={groups}
        onProperties={() => properties.onOpenChange(true)}
      />
    </>
  );
}

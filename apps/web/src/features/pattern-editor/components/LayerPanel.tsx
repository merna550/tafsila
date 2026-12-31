"use client";
/** The Layers tab (board `EditorDraw`): the layers of the drawing with eye and lock, the lines on screen, and the guides. */
import { LINE_STYLES } from "@tafsila/engine/viewer";
import { type EditorCommand, freeId } from "@tafsila/pattern-document";
import type { DocumentLayer, PatternDocument } from "@tafsila/schemas";
import { Button, IconButton, MenuButton } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement, ReactNode } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import type { HideableLine } from "../model/types";
import { CommitField } from "./CommitField";
import { useLayerName } from "./LayerSelect";
import { EyeIcon, LockIcon } from "./tool-icons";

/** Longest name of a layer or a piece. */
export const MAX_NAME_LENGTH = 60;

/** The line in front of a row: its colour and dash. */
const SWATCHES = {
  pieces: { className: "stroke-draw-cut", dash: LINE_STYLES.cut.dash.join(" ") },
  cut: { className: "stroke-draw-cut", dash: LINE_STYLES.cut.dash.join(" ") },
  stitch: { className: "stroke-draw-stitch", dash: LINE_STYLES.stitch.dash.join(" ") },
  construction: { className: "stroke-draw-construction", dash: LINE_STYLES.construction.dash.join(" ") },
  guides: { className: "stroke-draw-snap-point", dash: "3 3" },
} as const;

/** Props of {@link LayerRow}. */
interface LayerRowProps {
  /** The line in front. */
  readonly swatch: keyof typeof SWATCHES;
  /** The name. */
  readonly name: string;
  /** The name with what is on it; it can be a button. */
  readonly children: ReactNode;
  /** Whether new things are drawn on it. */
  readonly isActive?: boolean;
  /** Whether it is shown. */
  readonly isVisible: boolean;
  /** Shows or hides it. */
  readonly onEye: () => void;
  /** Whether it is locked; absent when there is nothing to lock. */
  readonly isLocked?: boolean;
  /** Locks or unlocks it. */
  readonly onLock?: () => void;
  /** Name for the browser tests. */
  readonly testId: string;
}

/**
 * One row: the line, the name, the eye and the lock.
 *
 * @param props - The row.
 * @returns The list item.
 */
function LayerRow({
  swatch,
  name,
  children,
  isActive = false,
  isVisible,
  onEye,
  isLocked,
  onLock,
  testId,
}: Readonly<LayerRowProps>): ReactElement {
  const t = useTranslations("patternEditor.layers");
  const { className, dash } = SWATCHES[swatch];
  return (
    <li
      className={`flex min-h-11 items-center rounded-md ps-2 ${isActive ? "bg-primary-soft" : ""}`}
      data-testid={testId}
    >
      <svg width={30} height={14} aria-hidden="true" className="shrink-0">
        <path
          d="M2 7H28"
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeDasharray={dash || undefined}
          className={className}
        />
      </svg>
      <span className="min-w-0 flex-1">{children}</span>
      <IconButton
        label={t(isVisible ? "hide" : "show", { name })}
        className={`w-9! shrink-0 ${isVisible ? "" : "text-muted!"}`}
        onClick={onEye}
        data-testid={`${testId}-eye`}
      >
        <EyeIcon isHidden={!isVisible} />
      </IconButton>
      {onLock ? (
        <IconButton
          label={t(isLocked ? "unlock" : "lock", { name })}
          className={`w-9! shrink-0 ${isLocked ? "" : "text-muted!"}`}
          onClick={onLock}
          data-testid={`${testId}-lock`}
        >
          <LockIcon isLocked={isLocked === true} />
        </IconButton>
      ) : (
        <span className="w-9 shrink-0" />
      )}
    </li>
  );
}

/** What only this visit shows or locks, and what changes it. */
export interface LayerView {
  /** Lines of every piece that are not shown. */
  readonly hiddenLines: ReadonlySet<HideableLine>;
  /** Shows or hides one of them. */
  readonly toggleLine: (line: HideableLine) => void;
  /** Whether guides are shown. */
  readonly areGuidesOn: boolean;
  /** Whether guides stay where they are. */
  readonly areGuidesLocked: boolean;
  /** Turns a switch of the guides on or off. */
  readonly toggle: (key: "areGuidesOn" | "areGuidesLocked") => void;
}

/** Props of {@link LayerPanel}. */
interface LayerPanelProps {
  /** The document. */
  readonly doc: PatternDocument;
  /** The chosen layer; the first one when it is gone. */
  readonly activeId: string | undefined;
  /** Chooses the layer to draw on. */
  readonly onActive: (layerId: string) => void;
  /** Runs an edit. */
  readonly run: (command: EditorCommand) => void;
  /** The rows that are not layers of the document. */
  readonly view: LayerView;
}

/** Props of the parts that change layers. */
interface LayerProps {
  /** The document. */
  readonly doc: PatternDocument;
  /** The layer to draw on. */
  readonly active: DocumentLayer | undefined;
  /** Runs an edit. */
  readonly run: (command: EditorCommand) => void;
}

/** A layer that is drawn on; pictures have their own tab later. */
type DrawnLayer = DocumentLayer & { readonly kind: "pieces" | "construction" };

/**
 * Whether a layer has a row.
 *
 * @param layer - The layer.
 * @returns False for a layer of pictures.
 */
function isDrawn(layer: DocumentLayer): layer is DrawnLayer {
  return layer.kind !== "reference";
}

/**
 * The layers of the document. Their eye and lock are saved with the drawing and can be undone.
 *
 * @param props - The document and the chosen layer.
 * @returns The rows.
 */
function LayerRows({
  doc,
  active,
  run,
  onActive,
}: Readonly<LayerProps & Pick<LayerPanelProps, "onActive">>): ReactElement {
  const t = useTranslations("patternEditor.layers");
  const nameOf = useLayerName();
  return (
    <>
      {doc.layers.filter(isDrawn).map((layer) => {
        const name = nameOf(layer);
        const isActive = layer.id === active?.id;
        const isPieces = layer.kind === "pieces";
        const count = (isPieces ? doc.pieces : doc.lines).filter((item) => item.layerId === layer.id).length;
        /**
         * Changes the layer.
         *
         * @param changes - What changes.
         * @returns Nothing.
         */
        const update = (changes: Partial<Pick<DocumentLayer, "visible" | "locked">>): void =>
          run({ type: "update-layer", payload: { layerId: layer.id, changes } });
        return (
          <LayerRow
            key={layer.id}
            swatch={layer.kind}
            name={name}
            isActive={isActive}
            isVisible={layer.visible}
            onEye={() => update({ visible: !layer.visible })}
            isLocked={layer.locked}
            onLock={() => update({ locked: !layer.locked })}
            testId={`layer-${layer.id}`}
          >
            <Button
              variant="text"
              aria-pressed={isActive}
              onClick={() => onActive(layer.id)}
              className="w-full flex-col items-start! gap-0! px-2! text-start text-sm! text-text!"
            >
              <span className="max-w-full truncate">{name}</span>
              <span className="text-xs font-medium text-muted">
                {t(isPieces ? "pieces" : "lines", { count })}
              </span>
            </Button>
          </LayerRow>
        );
      })}
    </>
  );
}

/**
 * The rows that are not layers of the document: the two lines of every piece, and the guides. They change only what this
 * visit shows.
 *
 * @param props - What is shown, and what changes it.
 * @returns The rows.
 */
function ViewRows({
  hiddenLines,
  toggleLine,
  areGuidesOn,
  areGuidesLocked,
  toggle,
}: Readonly<LayerView>): ReactElement {
  const t = useTranslations("patternEditor.layers");
  const text = "block px-2 text-sm font-medium text-text";
  return (
    <>
      {(["cut", "stitch"] as const).map((line) => (
        <LayerRow
          key={line}
          swatch={line}
          name={t(line)}
          isVisible={!hiddenLines.has(line)}
          onEye={() => toggleLine(line)}
          testId={`line-${line}`}
        >
          <span className={text}>{t(line)}</span>
        </LayerRow>
      ))}
      <LayerRow
        swatch="guides"
        name={t("guides")}
        isVisible={areGuidesOn}
        onEye={() => toggle("areGuidesOn")}
        isLocked={areGuidesLocked}
        onLock={() => toggle("areGuidesLocked")}
        testId="guides-row"
      >
        <span className={text}>{t("guides")}</span>
      </LayerRow>
    </>
  );
}

/**
 * The name of the chosen layer, and the button that removes it.
 *
 * @param props - The document and the chosen layer.
 * @returns The fields.
 */
function LayerDetails({
  doc,
  active,
  run,
}: Readonly<Omit<LayerProps, "active"> & { active: DocumentLayer }>): ReactElement {
  const t = useTranslations("patternEditor.layers");
  const nameOf = useLayerName();
  const isLast = doc.layers.filter((layer) => layer.kind === active.kind).length === 1;
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3">
      <CommitField
        key={active.id}
        label={t("name")}
        shown={nameOf(active)}
        read={(text) => (text.trim() === "" ? { error: t("nameNeeded") } : { value: text.trim() })}
        onCommit={(name) => run({ type: "update-layer", payload: { layerId: active.id, changes: { name } } })}
        maxLength={MAX_NAME_LENGTH}
        testId="layer-name"
      />
      <Button
        variant="text"
        disabled={isLast}
        className="self-start text-sm! text-danger!"
        onClick={() => run({ type: "remove-layer", payload: { layerId: active.id } })}
        data-testid="layer-remove"
      >
        {t("remove")}
      </Button>
      <p className="text-sm text-muted">{t(isLast ? "lastOne" : "removeText")}</p>
    </div>
  );
}

/**
 * Renders the tab.
 *
 * @param props - The document, the chosen layer and what this visit shows.
 * @returns The rows, the button for a new layer, and the details of the chosen one.
 */
export function LayerPanel({ doc, activeId, onActive, run, view }: Readonly<LayerPanelProps>): ReactElement {
  const t = useTranslations("patternEditor.layers");
  const dir = DIRECTION[useLocale() as AppLocale];
  const active = doc.layers.find((layer) => layer.id === activeId) ?? doc.layers[0];
  /**
   * Adds a layer and draws on it from now on.
   *
   * @param kind - What goes on it.
   */
  function add(kind: DrawnLayer["kind"]): void {
    const id = freeId("layer", new Set(doc.layers.map((layer) => layer.id)));
    const layer = {
      id,
      name: t("newName", { number: doc.layers.length + 1 }),
      visible: true,
      locked: false,
      kind,
    };
    run({ type: "add-layer", payload: { layer } });
    onActive(id);
  }
  return (
    <div className="flex flex-col gap-3 px-2 pb-4" data-testid="layer-panel">
      <ul aria-label={t("listLabel")} className="flex flex-col gap-1">
        <LayerRows doc={doc} active={active} run={run} onActive={onActive} />
      </ul>
      <ul aria-label={t("linesLabel")} className="flex flex-col gap-1 border-t border-line pt-3">
        <ViewRows {...view} />
      </ul>
      <MenuButton
        label={t("new")}
        dir={dir}
        className="w-full bg-surface-hover"
        items={[
          { key: "pieces", label: t("newPieces"), onSelect: () => add("pieces") },
          { key: "construction", label: t("newLines"), onSelect: () => add("construction") },
        ]}
      />
      {active ? <LayerDetails doc={doc} active={active} run={run} /> : null}
      <p className="text-sm text-muted">{t("note")}</p>
    </div>
  );
}

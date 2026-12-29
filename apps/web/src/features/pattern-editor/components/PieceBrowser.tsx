"use client";
/** The start panel: the pieces with their show and hide buttons, and the version's measurements (issue #550). */
import type { DocumentPiece, PatternDocument } from "@tafsila/schemas";
import { IconButton, Tabs, Tooltip } from "@tafsila/ui";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement, RefObject } from "react";
import { DIRECTION, type AppLocale } from "@/shared/i18n";
import { cmText } from "../model/cm-text";
import type { VariableRow } from "../model/variables";
import { EditorIcon, ToolIcon } from "./tool-icons";

/** What the list of pieces shows and changes. */
interface PieceListProps {
  /** The chosen piece. */
  readonly selectedId: string | undefined;
  /** The hidden pieces. */
  readonly hidden: ReadonlySet<string>;
  /** Chooses a piece. */
  readonly onSelect: (pieceId: string) => void;
  /** Shows or hides a piece. */
  readonly onToggleHidden: (pieceId: string) => void;
  /** Shows the place of a piece on the canvas. */
  readonly onReveal: (pieceId: string) => void;
}

/**
 * One piece: its name chooses it, the eye hides it.
 *
 * @param props - The piece and the state of the list.
 * @returns The row.
 */
function PieceRow({ piece, ...list }: Readonly<PieceListProps & { piece: DocumentPiece }>): ReactElement {
  const t = useTranslations("patternEditor.pieces");
  const locale = useLocale() as AppLocale;
  const isSelected = list.selectedId === piece.id;
  const isHidden = list.hidden.has(piece.id);
  const name = piece.name[locale];
  const { quantity, onFold } = piece.cut;
  return (
    <li
      className={`flex items-center rounded-md border ${isSelected ? "border-primary bg-primary-soft" : "border-transparent hover:bg-surface-hover"}`}
    >
      <button
        type="button"
        aria-pressed={isSelected}
        disabled={isHidden}
        onClick={() => list.onSelect(piece.id)}
        onDoubleClick={() => list.onReveal(piece.id)}
        data-testid={`piece-${piece.id}`}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-md px-3 text-start text-sm font-semibold text-text focus-visible:outline-2 focus-visible:outline-focus disabled:text-muted"
      >
        <span className="min-w-0 flex-1 truncate">{name}</span>
        <span className="shrink-0 font-medium text-muted">
          {t(onFold ? "onFold" : "count", { count: quantity })}
        </span>
      </button>
      <IconButton
        label={t(isHidden ? "show" : "hide", { name })}
        className="shrink-0 text-muted!"
        onClick={() => list.onToggleHidden(piece.id)}
      >
        <EditorIcon>
          <path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z" />
          <circle cx="12" cy="12" r="2.5" />
          {isHidden ? <path d="M4 20 20 4" /> : null}
        </EditorIcon>
      </IconButton>
    </li>
  );
}

/**
 * The measurements the version was drawn from; they are shown, not edited.
 *
 * @param props - Component props.
 * @param props.variables - The measurements.
 * @returns The list.
 */
function VariableList({ variables }: Readonly<{ variables: readonly VariableRow[] }>): ReactElement {
  const t = useTranslations("patternEditor.variables");
  const labels = useTranslations("measurements.labels");
  return (
    <section className="flex flex-col gap-2 border-t border-line p-3" data-testid="editor-variables">
      <h2 className="text-sm font-semibold text-muted">{t("title")}</h2>
      <dl className="flex flex-col gap-2 text-sm">
        {variables.map(({ field, mm }) => (
          <div key={field} className="flex justify-between gap-2">
            <dt className="text-text">{labels(field)}</dt>
            <dd className="font-semibold text-text">{t("value", { value: cmText(mm) })}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Props of {@link PieceBrowser}. */
interface PieceBrowserProps extends PieceListProps {
  /** The document. */
  readonly doc: PatternDocument;
  /** The measurements of the version. */
  readonly variables: readonly VariableRow[];
  /** Attached to the measurements, so the menu can scroll to them. */
  readonly variablesRef: RefObject<HTMLDivElement | null>;
}

/**
 * Renders the panel. Layers and images only say that they are coming.
 *
 * @param props - The document, the measurements and the reveal action.
 * @returns The panel; hidden on narrow screens.
 */
export function PieceBrowser({
  doc,
  variables,
  variablesRef,
  ...pieces
}: Readonly<PieceBrowserProps>): ReactElement {
  const t = useTranslations("patternEditor");
  const dir = DIRECTION[useLocale() as AppLocale];
  const newPiece = t("soon", { name: t("pieces.newPiece") });
  const list = (
    <div className="flex flex-col gap-3">
      <ul aria-label={t("pieces.listLabel")} className="flex flex-col gap-1 px-2">
        {doc.pieces.map((piece) => (
          <PieceRow key={piece.id} piece={piece} {...pieces} />
        ))}
      </ul>
      <Tooltip content={newPiece} dir={dir}>
        <IconButton
          label={newPiece}
          aria-disabled="true"
          className="mx-2 w-auto! cursor-not-allowed justify-start! px-3! text-sm! opacity-50"
        >
          <ToolIcon name="polygon" />
          {t("pieces.newPiece")}
        </IconButton>
      </Tooltip>
      <div ref={variablesRef}>
        <VariableList variables={variables} />
      </div>
    </div>
  );
  return (
    <aside className="hidden w-56 shrink-0 flex-col overflow-y-auto border-e border-line bg-surface lg:flex xl:w-60">
      <Tabs
        label={t("pieces.tabs")}
        dir={dir}
        items={[
          { value: "pieces", label: t("pieces.pieces"), content: list },
          { value: "layers", label: t("pieces.layers"), content: <SoonText text={t("pieces.layersSoon")} /> },
          { value: "images", label: t("pieces.images"), content: <SoonText text={t("pieces.imagesSoon")} /> },
        ]}
      />
    </aside>
  );
}

/**
 * The text of a panel that arrives with a later phase.
 *
 * @param props - Component props.
 * @param props.text - What is coming.
 * @returns The text.
 */
export function SoonText({ text }: Readonly<{ text: string }>): ReactElement {
  return <p className="px-4 text-sm text-muted">{text}</p>;
}

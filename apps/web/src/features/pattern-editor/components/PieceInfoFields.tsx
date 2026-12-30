"use client";
/** What can be typed of a whole piece: its name, how many are cut, its angle and its layer (FR-EDIT-06). */
import type { EditorCommand } from "@tafsila/pattern-document";
import type { DocumentPiece, PatternDocument } from "@tafsila/schemas";
import { toAsciiDigits } from "@tafsila/utils";
import { useLocale, useTranslations } from "next-intl";
import type { ReactElement } from "react";
import type { AppLocale } from "@/shared/i18n";
import { parseDecimal } from "../model/cm-input";
import { CommitField, type ReadText } from "./CommitField";
import { MAX_NAME_LENGTH } from "./LayerPanel";
import { LayerSelect } from "./LayerSelect";

/** Most times one piece is cut. */
const MAX_COUNT = 99;

/** Props of {@link PieceInfoFields}. */
interface PieceInfoFieldsProps {
  /** The document. */
  readonly doc: PatternDocument;
  /** The piece. */
  readonly piece: DocumentPiece;
  /** Runs an edit. */
  readonly run: (command: EditorCommand) => void;
}

/**
 * Renders the fields. A typed name goes into both languages, because the maker knows only one name for it.
 *
 * @param props - The piece and what runs an edit.
 * @returns The fields.
 */
export function PieceInfoFields({ doc, piece, run }: Readonly<PieceInfoFieldsProps>): ReactElement {
  const t = useTranslations("patternEditor.properties");
  const locale = useLocale() as AppLocale;
  const { id: pieceId } = piece;
  /**
   * Reads the count.
   *
   * @param text - What was typed.
   * @returns A whole number, or what is wrong.
   */
  function readCount(text: string): ReadText<number> {
    const digits = toAsciiDigits(text).trim();
    const value = /^\d{1,2}$/.test(digits) ? Number(digits) : 0;
    return value < 1 ? { error: t("countRange", { max: MAX_COUNT }) } : { value };
  }
  /**
   * Reads the angle.
   *
   * @param text - What was typed.
   * @returns Degrees, or what is wrong.
   */
  function readAngle(text: string): ReadText<number> {
    const value = parseDecimal(text);
    return value === null ? { error: t("notAngle") } : { value };
  }
  return (
    <>
      <CommitField<string>
        label={t("name")}
        shown={piece.name[locale]}
        read={(text) => (text.trim() === "" ? { error: t("nameNeeded") } : { value: text.trim() })}
        onCommit={(name) =>
          run({ type: "set-piece-info", payload: { pieceId, name: { ar: name, en: name } } })
        }
        maxLength={MAX_NAME_LENGTH}
        testId="piece-name"
      />
      <div className="grid grid-cols-2 items-end gap-3">
        <CommitField
          label={t("count")}
          shown={String(piece.cut.quantity)}
          read={readCount}
          onCommit={(quantity) => run({ type: "set-piece-info", payload: { pieceId, quantity } })}
          dir="ltr"
          inputMode="numeric"
          testId="piece-count"
        />
        <CommitField
          label={t("rotation")}
          shown={String(Number(piece.placement.rotationDeg.toFixed(1)))}
          read={readAngle}
          onCommit={(toDeg) => run({ type: "rotate-piece", payload: { pieceId, toDeg } })}
          dir="ltr"
          inputMode="decimal"
          testId="piece-angle"
        />
      </div>
      <LayerSelect doc={doc} target={{ pieceId }} layerId={piece.layerId} run={run} />
    </>
  );
}

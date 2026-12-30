"use client";
/** The pieces of the file, each with its picture, name, true size and a tick. */
import type { PieceOutline } from "@tafsila/pattern-document";
import { Checkbox } from "@tafsila/ui";
import { useTranslations } from "next-intl";
import { useId, useMemo, type ReactElement } from "react";
import { mmToCmText } from "@/shared/format";
import type { ImportAnswers } from "../model/import-state";
import { PieceImage } from "./PieceImage";

/** Props of {@link PieceRow}. */
interface PieceRowProps {
  /** The piece. */
  readonly piece: PieceOutline;
  /** Its place in the file, from 1: the name of a piece without one. */
  readonly number: number;
  /** The right size divided by the size in the file. */
  readonly correction: number;
  /** The answers. */
  readonly answers: ImportAnswers;
  /** Chooses the piece or leaves it out. */
  readonly onChoose: (id: string, isChosen: boolean) => void;
}

/**
 * Renders one piece. A piece that could not be made says why.
 *
 * @param props - The piece and the answers.
 * @returns The row.
 */
function PieceRow({ piece, number, correction, answers, onChoose }: Readonly<PieceRowProps>): ReactElement {
  const t = useTranslations("patternImport.pieces");
  const id = useId();
  const alone = useMemo(() => [piece], [piece]);
  const refused = answers.refused.find((one) => one.id === piece.id);
  return (
    <li className="flex items-center gap-3 border-b border-line py-2 last:border-b-0">
      <Checkbox
        id={id}
        checked={answers.chosen.has(piece.id)}
        onCheckedChange={(checked) => onChoose(piece.id, checked === true)}
      />
      <PieceImage pieces={alone} className="size-11" />
      <label htmlFor={id} className="flex min-h-11 min-w-0 flex-1 cursor-pointer flex-col justify-center">
        <strong className="break-words font-semibold">
          <bdi>{piece.name ?? t("unnamed", { number })}</bdi>
        </strong>
        <span className="text-sm text-muted">
          {t("size", {
            width: mmToCmText(piece.widthMm * correction),
            height: mmToCmText(piece.heightMm * correction),
          })}
          {piece.isPageFrame ? ` · ${t("frame")}` : null}
        </span>
        {refused ? <span className="text-sm font-semibold text-danger">{t(refused.reason)}</span> : null}
      </label>
    </li>
  );
}

/** Props of {@link PieceList}. */
interface PieceListProps extends Omit<PieceRowProps, "piece" | "number"> {
  /** The pieces in file order. */
  readonly pieces: readonly PieceOutline[];
}

/**
 * Renders the list; a long one scrolls.
 *
 * @param props - The pieces, the size and the answers.
 * @returns The list.
 */
export function PieceList({ pieces, ...row }: Readonly<PieceListProps>): ReactElement {
  const t = useTranslations("patternImport.pieces");
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h3 id={headingId} className="m-0 text-base font-semibold">
        {t("title")}
      </h3>
      <ul className="max-h-60 overflow-y-auto" data-testid="import-pieces">
        {pieces.map((piece, index) => (
          <PieceRow key={piece.id} piece={piece} number={index + 1} {...row} />
        ))}
      </ul>
    </section>
  );
}

/** The small picture of one or more imported pieces, drawn by us from numbers (decision 551). */
import { memo, useMemo, type CSSProperties, type ReactElement } from "react";
import type { PieceOutline } from "@tafsila/pattern-document";
import { pictureOf } from "../model/piece-picture";

/** Keeps the line the same thickness at any size. */
const SCREEN_STROKE: CSSProperties = { vectorEffect: "non-scaling-stroke" };

/** Props of {@link PieceImage}. */
interface PieceImageProps {
  /** The pieces at their places in the file. */
  readonly pieces: readonly PieceOutline[];
  /** Size of the picture. */
  readonly className: string;
}

/**
 * Renders the picture. It is decorative: names and sizes are written beside it.
 *
 * @param props - The pieces and the size.
 * @returns The picture.
 */
export const PieceImage = memo(function PieceImage({
  pieces,
  className,
}: Readonly<PieceImageProps>): ReactElement {
  const { viewBox, lines } = useMemo(() => pictureOf(pieces), [pieces]);
  return (
    <svg viewBox={viewBox} aria-hidden="true" className={`shrink-0 rounded-md bg-surface ${className}`}>
      {lines.map(({ id, d }) => (
        <path
          key={id}
          d={d}
          strokeWidth="1.5"
          strokeLinejoin="round"
          className="fill-primary/10 stroke-draw-cut"
          style={SCREEN_STROKE}
        />
      ))}
    </svg>
  );
});

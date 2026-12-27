/** A small, still drawing of a pattern scene: cut and stitch lines only, with no zoom, measure or keyboard handling. */
import type { ReactElement } from "react";
import type { PatternScene, ViewerLayers } from "../model/types";
import { ScenePieceView } from "./ScenePieceView";

/** The layers a thumbnail draws. */
const THUMBNAIL_LAYERS: ViewerLayers = {
  cut: true,
  stitch: true,
  notches: false,
  labels: false,
  grid: false,
};

/** Props of {@link PatternThumbnail}. */
interface PatternThumbnailProps {
  /** What to draw. */
  readonly scene: PatternScene;
  /** Accessible name of the drawing (already translated). */
  readonly label: string;
  /** Extra classes for the svg. */
  readonly className?: string;
}

/**
 * Draws every piece of the scene on its sheet, scaled to the width it is given.
 *
 * @param props - Scene, label and classes.
 * @returns An svg with one group per piece.
 */
export function PatternThumbnail({ scene, label, className }: Readonly<PatternThumbnailProps>): ReactElement {
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${scene.widthMm} ${scene.heightMm}`}
      className={className ?? "h-full w-full"}
      data-testid="pattern-thumbnail"
    >
      {scene.pieces.map((piece) => (
        <ScenePieceView
          key={piece.id}
          piece={piece}
          layers={THUMBNAIL_LAYERS}
          selected={false}
          highlight={[]}
        />
      ))}
    </svg>
  );
}

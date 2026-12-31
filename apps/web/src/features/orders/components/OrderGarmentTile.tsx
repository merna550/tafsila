/** The small rounded tile that stands for a piece on cards, rows and the order header: a dress outline in the stage's soft colour. */
import type { OrderStage } from "@tafsila/schemas";
import type { ReactElement } from "react";
import { STAGE_STYLES } from "@/entities/order";

/** Props for {@link OrderGarmentTile}. */
interface OrderGarmentTileProps {
  /** The order's stage, which sets the colour. */
  readonly stage: OrderStage;
  /** Side of the tile; the default suits a card. */
  readonly size?: "sm" | "md" | "lg";
}

/** Tile sizes. */
const SIZES = { sm: "size-8", md: "size-10", lg: "size-14" } as const;

/**
 * Draws the tile (decorative: the title next to it names the piece).
 *
 * @param props - Stage and size.
 * @returns The tile.
 */
export function OrderGarmentTile({ stage, size = "md" }: Readonly<OrderGarmentTileProps>): ReactElement {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-md ${SIZES[size]} ${STAGE_STYLES[stage].pill}`}
    >
      <svg viewBox="0 0 24 24" className="size-1/2" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M9 3h6l-1 5 4 13H6L10 8 9 3Z" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

/** Skeleton shapes that match a whole screen: cards, the orders board and a profile. */
import type { ReactElement } from "react";
import { cx } from "./styles";

/** Shared look of one placeholder shape: soft block with a calm shimmer (still under reduced motion). */
export const SKELETON_SHAPE = "skeleton-shimmer rounded-md bg-surface-hover";

/** Number of columns of the orders board (one per stage). */
export const BOARD_COLUMNS = 6;

/** Most cards a placeholder column shows; the columns get fewer in turn so the board looks alive. */
const CARDS_PER_COLUMN = 3;

/**
 * A grid of card placeholders.
 *
 * @param props - Card count and classes.
 * @returns The placeholder.
 */
export function SkeletonCards({
  count,
  className,
}: Readonly<{ count: number; className?: string }>): ReactElement {
  return (
    <div
      aria-hidden="true"
      data-testid="skeleton-cards"
      className={cx("grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4", className)}
    >
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className={cx(SKELETON_SHAPE, "h-28 rounded-lg")} />
      ))}
    </div>
  );
}

/**
 * Six board columns, each with a heading bar and a few card blocks.
 *
 * @param props - Classes.
 * @returns The placeholder.
 */
export function SkeletonBoard({ className }: Readonly<{ className?: string }>): ReactElement {
  return (
    <div
      aria-hidden="true"
      data-testid="skeleton-board"
      className={cx("flex gap-4 overflow-x-auto pb-2", className)}
    >
      {Array.from({ length: BOARD_COLUMNS }, (_, column) => (
        <div key={column} className="flex w-64 shrink-0 flex-col gap-3 rounded-lg bg-surface-hover p-3">
          <div className={cx(SKELETON_SHAPE, "h-5 w-24 bg-line")} />
          {Array.from({ length: CARDS_PER_COLUMN - (column % CARDS_PER_COLUMN) }, (_, card) => (
            <div key={card} className={cx(SKELETON_SHAPE, "h-24 w-full bg-surface")} />
          ))}
        </div>
      ))}
    </div>
  );
}

/**
 * A profile: round avatar, two text lines, then a tab bar and a content block.
 *
 * @param props - Classes.
 * @returns The placeholder.
 */
export function SkeletonProfile({ className }: Readonly<{ className?: string }>): ReactElement {
  return (
    <div aria-hidden="true" data-testid="skeleton-profile" className={cx("flex flex-col gap-6", className)}>
      <div className="flex items-center gap-4">
        <div className={cx(SKELETON_SHAPE, "size-16 rounded-full")} />
        <div className="flex flex-1 flex-col gap-2">
          <div className={cx(SKELETON_SHAPE, "h-5 w-48")} />
          <div className={cx(SKELETON_SHAPE, "h-4 w-32")} />
        </div>
      </div>
      <div className={cx(SKELETON_SHAPE, "h-10 w-full max-w-md")} />
      <div className={cx(SKELETON_SHAPE, "h-48 w-full rounded-lg")} />
    </div>
  );
}

/** Reveal: fades a block in with a small rise on page entrance; the index staggers siblings. */
import type { CSSProperties, HTMLAttributes, ReactElement } from "react";
import { cx } from "./styles";

/** Step between two staggered siblings, in milliseconds (board: 60 ms). */
export const REVEAL_STEP_MS = 60;
/** Highest stagger index; later siblings share it so a long list never waits seconds. */
export const REVEAL_MAX_INDEX = 8;

/**
 * The style that staggers an `animate-rise` element: use it on a tag Reveal cannot wrap (for example a list item).
 *
 * @param index - Position among siblings; 0 starts at once, each step waits 60 ms more, capped at 8.
 * @returns A style carrying the `--reveal-delay` custom property.
 */
export function revealStyle(index: number): CSSProperties {
  const step = Math.min(Math.max(index, 0), REVEAL_MAX_INDEX);
  return { "--reveal-delay": `${step * REVEAL_STEP_MS}ms` } as CSSProperties;
}

/** Props for {@link Reveal}. */
export interface RevealProps extends HTMLAttributes<HTMLDivElement> {
  /** Position among siblings; 0 starts at once, each step waits 60 ms more, capped at 8. */
  readonly index?: number;
}

/**
 * Wraps content in a div that plays the `animate-rise` entrance; reduced motion switches it off globally.
 *
 * @param props - Stagger index, classes and native div props.
 * @returns The wrapper element.
 * @example
 * <Reveal index={2}><OrderStageBar /></Reveal>
 */
export function Reveal({ index = 0, className, style, ...rest }: Readonly<RevealProps>): ReactElement {
  return (
    <div className={cx("animate-rise", className)} style={{ ...revealStyle(index), ...style }} {...rest} />
  );
}

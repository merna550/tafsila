/** A five-step bar meter with the level as a number beside it, as the admin catalogue shows fabric properties. */
import type { ReactElement } from "react";

/** Number of steps in the meter. */
const STEPS = 5;

/** Props for {@link LevelBars}. */
interface LevelBarsProps {
  /** Level from 1 to 5. */
  readonly level: number;
}

/**
 * Renders the filled and empty bars and the number (the number is read by screen readers, the bars are decorative).
 *
 * @param props - The level.
 * @returns The meter.
 */
export function LevelBars({ level }: Readonly<LevelBarsProps>): ReactElement {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className="inline-flex gap-0.5">
        {Array.from({ length: STEPS }, (_, step) => (
          <span key={step} className={`h-2 w-3 rounded-sm ${step < level ? "bg-primary" : "bg-line"}`} />
        ))}
      </span>
      <span className="text-sm text-muted">{level}</span>
    </span>
  );
}

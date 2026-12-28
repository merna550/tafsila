/** Dress-form drawing for the guide: one shared mannequin with the dashed line of one measurement. */
import type { ReactElement } from "react";
import type { MeasurementField } from "../model/field-groups";
import { GUIDE_VIEW_HEIGHT, markOf, GUIDE_VIEW_WIDTH } from "../guide/guide-marks";

/** Props for {@link GuideIllustration}. */
interface GuideIllustrationProps {
  /** The measurement to draw; none draws the bare dress form. */
  readonly field?: MeasurementField;
  /** Accessible description (already translated). */
  readonly label: string;
}

/** Torso of the dress form: shoulders (y42), bust (y72), waist (y100) and hip (y128) match `guide-marks.json`. */
const TORSO =
  "M52 36 C46 40 38 41 36 46 C34 54 37 64 36 72 C36 84 40 92 40 100 C40 112 33 120 33 128 L35 140 C45 145 75 145 85 140 L87 128 C87 120 80 112 80 100 C80 92 84 84 84 72 C83 64 86 54 84 46 C82 41 74 40 68 36 Z";

/** Right half of the torso, painted darker to give the figure volume. */
const TORSO_SHADE =
  "M60 38 C66 39 74 40 84 46 C86 54 83 64 84 72 C84 84 80 92 80 100 C80 112 87 120 87 128 L85 140 C80 143 70 145 60 145 Z";

/** Soft arm silhouettes that give the arm lines something to measure. */
const ARMS = [
  "M36 46 C29 60 25 84 22 104 L29 106 C31 88 35 66 39 52 Z",
  "M84 46 C91 60 95 84 98 104 L91 106 C89 88 85 66 81 52 Z",
];

/**
 * Draws the dress-form illustration of a measurement.
 *
 * @param props - The measurement and its description.
 * @returns An SVG image.
 */
export function GuideIllustration({ field, label }: Readonly<GuideIllustrationProps>): ReactElement {
  const mark = field ? markOf(field) : undefined;
  return (
    <svg
      role="img"
      aria-label={label}
      data-field={field}
      viewBox={`0 0 ${GUIDE_VIEW_WIDTH} ${GUIDE_VIEW_HEIGHT}`}
      className="h-full max-h-72 w-full"
    >
      <ellipse
        cx="60"
        cy="191"
        rx="24"
        ry="5"
        className="fill-surface-hover stroke-border"
        strokeWidth="1.5"
      />
      <path d="M60 145 L60 188" className="stroke-border" strokeWidth="3" strokeLinecap="round" />
      {ARMS.map((d) => (
        <path
          key={d}
          d={d}
          className="fill-surface-hover stroke-border"
          strokeWidth="1"
          strokeLinejoin="round"
        />
      ))}
      <path
        d="M53 22 L67 22 L68 38 L52 38 Z"
        className="fill-background stroke-border"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="60" cy="16" r="5" className="fill-background stroke-border" strokeWidth="1.5" />
      <path d={TORSO} className="fill-background stroke-border" strokeWidth="1.5" strokeLinejoin="round" />
      <path d={TORSO_SHADE} className="fill-border opacity-30" />
      <path d="M60 38 L60 145" className="stroke-border" strokeWidth="0.75" strokeDasharray="2 2" />
      {mark ? (
        <>
          <path d={mark.path} className="fill-none stroke-primary" strokeWidth="2" strokeDasharray="4 3" />
          <circle cx={mark.dot[0]} cy={mark.dot[1]} r="3" className="fill-saffron" />
        </>
      ) : null}
    </svg>
  );
}

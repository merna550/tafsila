/** The choices of the "pattern with these measurements" dialog and the pure rules around them (issue #506). Lengths are in mm. */
import { defaultSeamAllowanceMm, type EaseProfile, type EdgeKind } from "@tafsila/schemas";
import type { PatternOptionsValue } from "@/features/pattern-options";
import type { PageRequest } from "@/features/pattern-page";

/** What she has chosen so far; a value she has not touched follows the chosen design's saved version. */
export interface GenerateChoices {
  /** The chosen design, or null before a choice. */
  readonly designId: string | null;
  /** Ease she picked by hand, or null to keep the design's. */
  readonly ease: EaseProfile | null;
  /** Seam allowances she changed by hand. */
  readonly seam: Readonly<Partial<Record<EdgeKind, number>>>;
}

/** The dialog's starting point: nothing chosen. */
export const NO_CHOICES: GenerateChoices = { designId: null, ease: null, seam: {} };

/**
 * Chooses a design; ease and seam changes she made stay.
 *
 * @param choices - Current choices.
 * @param designId - The design.
 * @returns The new choices.
 */
export function chooseDesign(choices: GenerateChoices, designId: string): GenerateChoices {
  return { ...choices, designId };
}

/**
 * Sets the ease by hand.
 *
 * @param choices - Current choices.
 * @param ease - The preference.
 * @returns The new choices.
 */
export function chooseEase(choices: GenerateChoices, ease: EaseProfile): GenerateChoices {
  return { ...choices, ease };
}

/**
 * Sets one seam allowance by hand.
 *
 * @param choices - Current choices.
 * @param kind - Edge kind.
 * @param mm - Allowance in mm.
 * @returns The new choices.
 */
export function chooseSeam(choices: GenerateChoices, kind: EdgeKind, mm: number): GenerateChoices {
  return { ...choices, seam: { ...choices.seam, [kind]: mm } };
}

/**
 * Puts every seam allowance back to its default.
 *
 * @param choices - Current choices.
 * @returns The new choices.
 */
export function resetSeam(choices: GenerateChoices): GenerateChoices {
  return { ...choices, seam: defaultSeamAllowanceMm() };
}

/**
 * The options the dialog shows and sends: the design's saved ones with her hand-made changes on top.
 *
 * @param base - The options of the chosen design's saved version.
 * @param choices - Her choices.
 * @returns The options.
 */
export function effectiveOptions(base: PatternOptionsValue, choices: GenerateChoices): PatternOptionsValue {
  return {
    ...base,
    easeProfile: choices.ease ?? base.easeProfile,
    seamAllowanceMm: { ...base.seamAllowanceMm, ...choices.seam },
  };
}

/**
 * What the pattern page is asked for: this client, this set, and the shown ease and seam allowances.
 *
 * @param clientId - The client.
 * @param setId - The measurement set.
 * @param options - The options shown in the dialog.
 * @returns The request for `patternHref`.
 */
export function generateRequest(clientId: string, setId: string, options: PatternOptionsValue): PageRequest {
  return { clientId, setId, ease: options.easeProfile, seam: options.seamAllowanceMm };
}

/** The plugin interfaces every garment feature and validation rule implements (ARCHITECTURE §3). */
import type { DesignSpec, ValidationCheck } from "@tafsila/schemas";
import type { DraftContext } from "./draft-context";

/** The part of a context that a rule about finished pieces reads; a hand-drawn pattern has no design to add. */
export type PiecesContext = Pick<DraftContext, "pieces">;

/**
 * One validation rule (FR-VAL-xx): runs on the finished context and reports checks. A rule that needs only the pieces
 * is a `ValidationRule<PiecesContext>` and also runs on a pattern document.
 */
export interface ValidationRule<Context extends PiecesContext = DraftContext> {
  /** The check id this rule reports. */
  readonly id: ValidationCheck["id"];
  /** Stable failure code, used to keep report order deterministic before the rule runs. */
  readonly code: string;
  /** Whether the rule matters for this context. */
  appliesTo(ctx: Context): boolean;
  /** Runs the rule; never throws for bad geometry, reports `fail` instead. */
  run(ctx: Context): ValidationCheck;
  /** Optional multi-row runner for rules that report once per seam, line, notch or dart. */
  runMany?(ctx: Context): readonly ValidationCheck[];
}

/** A garment feature (neckline, sleeve, closure...). Pure: returns a new context and never edits another module's work. */
export interface FeatureModule {
  /** Unique id, e.g. "neckline-v". */
  readonly id: string;
  /** Run order; lower first, ties broken by id. */
  readonly order: number;
  /** Whether the design asks for this feature. */
  appliesTo(spec: DesignSpec): boolean;
  /** Draws the feature by returning a new context. */
  draft(ctx: DraftContext): DraftContext;
  /** Rules this module contributes. */
  readonly validations?: readonly ValidationRule[];
}

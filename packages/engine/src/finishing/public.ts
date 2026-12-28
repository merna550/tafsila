/** Entry `@tafsila/engine/finishing` (spike #541): the finishing steps an edited document runs through. */
export { withSeamAllowance } from "./seam-allowance";
export { completeNotches } from "./notches";
export { completePiece } from "../pipeline/generate-pattern";
export { placeLabelsStep } from "../layout/place-labels";
export type { DraftContext, PieceDraft } from "../pipeline/draft-context";
export { createContext, withPieces } from "../pipeline/draft-context";
export { rawInputHash } from "../pipeline/input-hash";
export { buildReport } from "../pipeline/steps";
export { STRUCTURAL_RULES } from "../validation/rules/structural";
export { LABEL_RULES } from "../validation/rules/labels";
export { SEAM_MATCH_RULES } from "../validation/rules/seam-match";
export { NOTCH_RULES } from "../validation/rules/notches";
export { DART_RULES } from "../validation/rules/darts";

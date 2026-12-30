/**
 * Public entry `@tafsila/engine/finishing`: finishes pieces that were drawn or edited by hand (issue #548). It runs the
 * same allowance, notch, label and validation steps as `generatePattern`, without a design or measurements.
 */
export {
  type DrawingInput,
  finishDrawing,
  type FinishedOutline,
  finishOutline,
} from "../pipeline/finish-drawing";
export { defaultGrainLine } from "./grain";
export type { PieceDraft } from "../pipeline/draft-context";
export { layoutSheet } from "../render/sheet-layout";
export { rawInputHash } from "../pipeline/input-hash";

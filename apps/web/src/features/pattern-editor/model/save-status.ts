/** What the editor says about saving, from the state of the autosave (issues #575, #550). */
import type { BadgeTone } from "@tafsila/ui";
import type { AutosaveState } from "@/entities/pattern-document";
import type { ApiError } from "@/shared/api";

/** What the user sees; the message keys are `patternEditor.save.<status>`. */
export type SaveStatus = "saved" | "saving" | "unsaved" | "failed" | "offline" | "conflict";

/** Tone of the badge of each status. */
export const SAVE_TONES: Readonly<Record<SaveStatus, BadgeTone>> = {
  saved: "success",
  saving: "info",
  unsaved: "warning",
  failed: "danger",
  offline: "neutral",
  conflict: "warning",
};

/** The code of a request that never left the device or got no connection. */
const NETWORK_CODE = "NETWORK_ERROR";

/**
 * Reads the status.
 *
 * @param state - State of the autosave.
 * @param isRefused - Whether keeping or restoring a version was refused because the document changed elsewhere.
 * @returns The status to show.
 */
export function saveStatusOf(state: AutosaveState, isRefused: boolean): SaveStatus {
  if (isRefused) return "conflict";
  if (state.status === "pending") return "unsaved";
  if (state.status === "retrying") return state.code === NETWORK_CODE ? "offline" : "failed";
  return state.status;
}

/** Why edits are not saved: the server was not reached and we try again, or it refused them for a reason. */
export type SaveProblem = "retry" | ApiError;

/**
 * The problem to show after a state of the autosave. It stays while the next try waits or runs, so the line over the
 * drawing does not come and go with every try.
 *
 * @param before - The problem shown so far.
 * @param state - The new state.
 * @returns The problem, or null when there is none.
 */
export function nextProblem(before: SaveProblem | null, state: AutosaveState): SaveProblem | null {
  if (state.status === "retrying") return "retry";
  if (state.status === "failed") return state.error;
  // A conflict asks its own question.
  if (state.status === "saved" || state.status === "conflict") return null;
  return before;
}

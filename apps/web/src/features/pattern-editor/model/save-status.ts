/** What the editor says about saving, from the state of the autosave (issue #575). */
import type { BadgeTone } from "@tafsila/ui";
import type { AutosaveState } from "@/entities/pattern-document";

/** What the user sees; the message keys are `patternEditor.save.<status>`. */
export type SaveStatus = "saved" | "saving" | "retrying" | "failed" | "conflict";

/** Tone of the badge of each status. */
export const SAVE_TONES: Readonly<Record<SaveStatus, BadgeTone>> = {
  saved: "success",
  saving: "neutral",
  retrying: "warning",
  failed: "danger",
  conflict: "danger",
};

/**
 * Reads the status. The short wait before a save already says "saving", so the badge changes once and not twice.
 *
 * @param state - State of the autosave.
 * @param isRefused - Whether keeping or restoring a version was refused because the document changed elsewhere.
 * @returns The status to show.
 */
export function saveStatusOf(state: AutosaveState, isRefused: boolean): SaveStatus {
  if (isRefused) return "conflict";
  return state.status === "pending" ? "saving" : state.status;
}

import { useState } from "react";

/** Tracks which sidebar section is open and whether the user has switched section since the page loaded. */
interface SectionState {
  /** First path segment of the page shown now. */
  readonly section: string;
  /** True once a different section was opened. */
  readonly switched: boolean;
}

/**
 * The sidebar section a path belongs to: its first segment, so detail pages stay in their section.
 *
 * @param pathname - Current path without the language prefix.
 * @returns The first segment (empty for the root).
 */
export function sectionOf(pathname: string): string {
  return pathname.split("/")[1] ?? "";
}

/**
 * Next state when the path changes: a new section marks the state as switched, the same section keeps it.
 *
 * @param state - Previous state.
 * @param pathname - Current path without the language prefix.
 * @returns The state to keep.
 */
export function nextSectionState(state: SectionState, pathname: string): SectionState {
  const section = sectionOf(pathname);
  return section === state.section ? state : { section, switched: true };
}

/**
 * Gives the fade-in class for the content area, only after the visitor switched section (ADR-517 opacity fade,
 * removed by the global reduced-motion rule). The first render has no class, so loading shows no flash.
 *
 * @param pathname - Current path without the language prefix.
 * @returns `animate-fade-in` after a section switch, otherwise an empty string.
 */
export function useSectionTransitionClass(pathname: string): string {
  const [state, setState] = useState<SectionState>({ section: sectionOf(pathname), switched: false });
  const next = nextSectionState(state, pathname);
  if (next !== state) setState(next);
  return next.switched ? "animate-fade-in" : "";
}
